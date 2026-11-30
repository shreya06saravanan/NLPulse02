"""Medical reports: draft → in review → read aloud → finalised. Patients see only finalised, paid reports."""
import hashlib
import json
from datetime import datetime

from fastapi import APIRouter, Depends, HTTPException
from pydantic import BaseModel, Field

from .. import records, safety, security
from ..db import notify, tx
from .appointments import own_appointment

router = APIRouter(prefix="/api/reports", tags=["Medical reports"])

class Medicine(BaseModel):
    name: str = Field(default="", max_length=100)
    dose: str = Field(default="", max_length=60)
    frequency: str = Field(default="", max_length=40)
    duration: str = Field(default="", max_length=40)
    instructions: str = Field(default="", max_length=200)

class Content(BaseModel):
    conditions: str = Field(default="", max_length=3000)
    diagnosis: str = Field(default="", max_length=3000)
    medicines: list[Medicine] = Field(default=[], max_length=20)
    pharmacy: str = Field(default="", max_length=500)
    advice: str = Field(default="", max_length=3000)
    follow_up: str = Field(default="", max_length=1000)

class ReadBack(BaseModel):
    content_hash: str = Field(max_length=64)
    method: str = Field(pattern="^(speech|manual)$")

class Finalize(BaseModel):
    patient_name: str = Field(max_length=80)
    birth_year: int
    accept_responsibility: bool
    warnings_reviewed: bool = False
    ongoing: bool = False

def digest(content: dict) -> str:
    return hashlib.sha256(json.dumps(content, sort_keys=True, ensure_ascii=False).encode()).hexdigest()

def load(db, appointment_id: int):
    return db.execute("SELECT * FROM reports WHERE appointment_id=%s", (appointment_id,)).fetchone()

def doctor_view(db, appt: dict) -> dict:
    report = load(db, appt["id"])
    person = records.view(db, appt["profile_id"])
    content = json.loads(security.decrypt(report["content_enc"])) if report else Content().model_dump()
    intake = security.decrypt(appt["intake_enc"])
    return {
        "appointment_id": appt["id"], "status": report["status"] if report else "new", "content": content,
        "content_hash": digest(content), "read_back_done": bool(report) and report["readback_hash"] == digest(content),
        "safety": safety.check_prescription(content["medicines"], person["allergies"], person["age"], person),
        "patient": person, "symptoms": security.decrypt(appt["symptoms_enc"]),
        "intake": json.loads(intake) if intake else None,
    }

@router.get("/{appointment_id}")
def read_report(appointment_id: int, user=Depends(security.current_user)):
    with tx() as db:
        appt = own_appointment(db, appointment_id, user)
        if user["role"] == "doctor":
            return doctor_view(db, appt)
        report = load(db, appointment_id)
        if not report or report["status"] != "finalized":
            raise HTTPException(404, "Your doctor has not finalised this report yet.")
        names = db.execute(
            "SELECT u.name AS doctor_name, d.specialty, d.qualifications, d.registration_no, d.report_fee, d.hospital "
            "FROM users u JOIN doctors d ON d.user_id=u.id WHERE u.id=%s", (appt["doctor_id"],)).fetchone()
        paid = db.execute("SELECT reference, amount FROM payments WHERE appointment_id=%s AND purpose='report' AND status='success'",
                          (appointment_id,)).fetchone()
        base = {**names, "appointment_id": appointment_id, "patient_name": records.raw(db, appt["profile_id"])["name"],
                "visit": appt["starts_at"], "finalized_at": report["finalized_at"]}
        if not paid:
            return {**base, "locked": True}
        db.execute("INSERT INTO report_access_log (report_id,user_id,action) VALUES (%s,%s,'viewed')", (report["id"], user["id"]))
        videos = db.execute("SELECT title,url,note FROM recommendations WHERE patient_id=%s AND doctor_id=%s ORDER BY created_at DESC",
                            (user["id"], appt["doctor_id"])).fetchall()
        return {**base, "locked": False, "receipt": paid, "recommendations": videos,
                "content": json.loads(security.decrypt(report["content_enc"]))}

@router.put("/{appointment_id}")
def save_report(appointment_id: int, body: Content, user=Depends(security.doctor)):
    content = body.model_dump()
    with tx() as db:
        appt = own_appointment(db, appointment_id, user)
        if appt["status"] not in ("confirmed", "completed"):
            raise HTTPException(409, "Reports can be written only for confirmed visits.")
        report = load(db, appointment_id)
        if report and report["status"] == "finalized":
            raise HTTPException(409, "A finalised report cannot be edited.")
        # Any edit returns the report to draft and cancels the earlier read-back.
        db.execute(
            "INSERT INTO reports (appointment_id,doctor_id,patient_id,content_enc) VALUES (%s,%s,%s,%s) "
            "ON CONFLICT (appointment_id) DO UPDATE SET content_enc=EXCLUDED.content_enc, status='draft', "
            "readback_hash='', updated_at=now()",
            (appointment_id, user["id"], appt["patient_id"], security.encrypt(json.dumps(content, ensure_ascii=False))))
        return doctor_view(db, appt)

@router.post("/{appointment_id}/review")
def submit_for_review(appointment_id: int, user=Depends(security.doctor)):
    with tx() as db:
        appt = own_appointment(db, appointment_id, user)
        view = doctor_view(db, appt)
        if view["status"] != "draft":
            raise HTTPException(409, "Save a draft before starting the review.")
        if not view["content"]["diagnosis"].strip():
            raise HTTPException(400, "Add a diagnosis before review.")
        if view["safety"]["blockers"]:
            raise HTTPException(400, "Fix the prescription problems first.")
        db.execute("UPDATE reports SET status='in_review', updated_at=now() WHERE appointment_id=%s", (appointment_id,))
        return doctor_view(db, appt)

@router.post("/{appointment_id}/read-back")
def confirm_read_back(appointment_id: int, body: ReadBack, user=Depends(security.doctor)):
    with tx() as db:
        appt = own_appointment(db, appointment_id, user)
        view = doctor_view(db, appt)
        if view["status"] != "in_review" or body.content_hash != view["content_hash"]:
            raise HTTPException(409, "The report changed. Review and listen to it again.")
        db.execute("UPDATE reports SET readback_hash=%s, readback_method=%s WHERE appointment_id=%s",
                   (body.content_hash, body.method, appointment_id))
        return doctor_view(db, appt)

@router.post("/{appointment_id}/finalize")
def finalize(appointment_id: int, body: Finalize, user=Depends(security.doctor)):
    with tx() as db:
        appt = own_appointment(db, appointment_id, user)
        db.execute("SELECT 1 FROM reports WHERE appointment_id=%s FOR UPDATE", (appointment_id,))
        view = doctor_view(db, appt)
        if view["status"] != "in_review":
            raise HTTPException(409, "Only a report in review can be finalised.")
        if not view["read_back_done"]:
            raise HTTPException(409, "Listen to the full report before finalising.")
        if view["safety"]["blockers"]:
            raise HTTPException(409, "Fix the prescription problems first.")
        if view["safety"]["warnings"] and not body.warnings_reviewed:
            raise HTTPException(400, "Confirm that you have checked the safety warnings.")
        born = view["patient"]["birth_year"]
        if body.patient_name.strip().lower() != view["patient"]["name"].lower() or (born and body.birth_year != born):
            raise HTTPException(400, "Name or birth year does not match this patient. Check you have the right person.")
        if not body.accept_responsibility:
            raise HTTPException(400, "Accept the clinical responsibility statement.")
        report = db.execute(
            "UPDATE reports SET status='finalized', safety=%s::jsonb, finalized_at=now() WHERE appointment_id=%s RETURNING id",
            (json.dumps(view["safety"]), appointment_id)).fetchone()
        for med in view["content"]["medicines"]:
            db.execute(
                "INSERT INTO prescriptions (report_id,medicine_enc,dose_enc,frequency,duration,instructions_enc) VALUES (%s,%s,%s,%s,%s,%s)",
                (report["id"], security.encrypt(med["name"]), security.encrypt(med["dose"]), med["frequency"],
                 med["duration"], security.encrypt(med["instructions"])))
        db.execute("UPDATE appointments SET status='completed' WHERE id=%s", (appointment_id,))
        records.from_report(db, appt["profile_id"], user["name"], appointment_id, view["content"], body.ongoing)
        db.execute("INSERT INTO report_access_log (report_id,user_id,action) VALUES (%s,%s,'finalised')", (report["id"], user["id"]))
        notify(db, appt["patient_id"], "Your report is ready", f"{user['name']} finalised your report.", f"/report/{appointment_id}")
        return doctor_view(db, appt)
