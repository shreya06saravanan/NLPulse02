"""Booking, sandbox payments, appointment lists, patient records, ratings and video-call signalling."""
import json
import secrets
from datetime import datetime, timedelta

from fastapi import APIRouter, Depends, HTTPException
from pydantic import BaseModel, Field

from .. import config, records, security
from ..db import notify, tx
from .doctors import free_slots

router = APIRouter(prefix="/api", tags=["Appointments and payments"])

class Intake(BaseModel):
    """The symptom report the patient confirmed. The web app renders it in any supported language."""
    lang: str = Field(max_length=5)
    words: list[str] = Field(max_length=20)
    symptoms: list[str] = Field(default=[], max_length=40)
    denied: list[str] = Field(default=[], max_length=40)
    amount: int | None = None
    unit: str = Field(default="", max_length=10)
    severity: str = Field(default="", max_length=10)
    device: str | None = Field(default=None, max_length=3000)

class Cancel(BaseModel):
    category: str = Field(default="", max_length=60)
    detail: str = Field(default="", max_length=300)

REASONS = ["Medical emergency", "Surgery or ward duty", "Doctor is unwell", "Needs another specialist", "Clinic closed"]

class Booking(BaseModel):
    doctor_id: int
    starts_at: str
    mode: str = Field(pattern="^(in_person|video)$")
    symptoms: str = Field(default="", max_length=2000)
    consent: bool
    profile_id: int | None = None
    intake: Intake | None = None

class Payment(BaseModel):
    appointment_id: int
    purpose: str = Field(pattern="^(consultation|report)$")
    method: str = Field(pattern="^(card|upi)$")
    account: str = Field(min_length=3, max_length=60)  # sandbox test card number or UPI ID; never stored
    idempotency_key: str = Field(min_length=8, max_length=64)

class VideoSuggestion(BaseModel):
    note: str = Field(default="", max_length=300)

class Rating(BaseModel):
    stars: int = Field(ge=1, le=5)
    comment: str = Field(default="", max_length=500)

class Signal(BaseModel):
    kind: str = Field(pattern="^(hello|ready|offer|answer|ice|bye)$")
    payload: dict = {}

def expire_holds(db) -> None:
    db.execute("UPDATE appointments SET status='cancelled' WHERE status='pending_payment' AND hold_expires_at < now()")

def own_appointment(db, appointment_id: int, user: dict) -> dict:
    """Load an appointment only if the signed-in person is its patient or its doctor."""
    column = "patient_id" if user["role"] == "patient" else "doctor_id"
    row = db.execute(f"SELECT * FROM appointments WHERE id=%s AND {column}=%s", (appointment_id, user["id"])).fetchone()
    if not row:
        raise HTTPException(404, "Appointment not found.")
    return row

@router.post("/appointments")
def book(body: Booking, user=Depends(security.patient)):
    if not body.consent:
        raise HTTPException(400, "Please agree to share your details with this doctor.")
    try:
        starts = datetime.fromisoformat(body.starts_at).astimezone(config.IST)
    except ValueError:
        raise HTTPException(400, "Choose a time from the list.")
    with tx() as db:
        expire_holds(db)
        doc = db.execute("SELECT accepting, verified FROM doctors WHERE user_id=%s", (body.doctor_id,)).fetchone()
        if not doc or not (doc["accepting"] and doc["verified"]):
            raise HTTPException(409, "This doctor is not taking bookings right now.")
        if starts.isoformat() not in free_slots(db, body.doctor_id, starts.date()):
            raise HTTPException(409, "That time was just taken. Pick another time.")
        if db.execute("SELECT 1 FROM appointments WHERE patient_id=%s AND starts_at=%s AND status<>'cancelled'",
                      (user["id"], starts)).fetchone():
            raise HTTPException(409, "You already have an appointment at this time.")
        profile_id = body.profile_id or db.execute("SELECT active_profile FROM users WHERE id=%s",
                                                   (user["id"],)).fetchone()["active_profile"]
        if not db.execute("SELECT 1 FROM profiles WHERE id=%s AND user_id=%s", (profile_id, user["id"])).fetchone():
            raise HTTPException(404, "Choose who this appointment is for.")
        intake = json.dumps(body.intake.model_dump(), ensure_ascii=False) if body.intake else ""
        row = db.execute(
            "INSERT INTO appointments (patient_id,doctor_id,starts_at,mode,status,symptoms_enc,profile_id,intake_enc,hold_expires_at) "
            "VALUES (%s,%s,%s,%s,'pending_payment',%s,%s,%s, now() + make_interval(mins => %s)) "
            "ON CONFLICT DO NOTHING RETURNING id, hold_expires_at",
            (user["id"], body.doctor_id, starts, body.mode, security.encrypt(body.symptoms),
             profile_id, security.encrypt(intake), config.HOLD_MINUTES)).fetchone()
        if not row:
            raise HTTPException(409, "That time was just taken. Pick another time.")
    return row

def sandbox_gateway(method: str, account: str) -> str:
    """Simulated gateway. Returns an empty string on success, otherwise the decline reason."""
    value = account.replace(" ", "").lower()
    if method == "card":
        if value == "4111111111111111":
            return ""
        return "Card declined by the bank." if value == "4000000000000002" else "Use a sandbox test card number."
    if value == "success@sandbox":
        return ""
    return "UPI request was not approved." if value == "fail@sandbox" else "Use a sandbox UPI ID."

@router.post("/payments")
def pay(body: Payment, user=Depends(security.patient)):
    with tx() as db:
        previous = db.execute("SELECT * FROM payments WHERE idempotency_key=%s", (body.idempotency_key,)).fetchone()
        if previous:  # a retried request after a dropped connection must not charge twice
            if previous["patient_id"] != user["id"]:
                raise HTTPException(409, "Start the payment again.")
            return previous
        expire_holds(db)
        appt = own_appointment(db, body.appointment_id, user)
        paid = db.execute("SELECT * FROM payments WHERE appointment_id=%s AND purpose=%s AND status='success'",
                          (appt["id"], body.purpose)).fetchone()
        if paid:
            return paid
        doc = db.execute("SELECT fee, report_fee FROM doctors WHERE user_id=%s", (appt["doctor_id"],)).fetchone()
        if body.purpose == "consultation":
            if appt["status"] != "pending_payment":
                raise HTTPException(409, "This booking is no longer waiting for payment. Book a new time.")
            amount = doc["fee"]
        else:
            if not db.execute("SELECT 1 FROM reports WHERE appointment_id=%s AND status='finalized'", (appt["id"],)).fetchone():
                raise HTTPException(409, "The doctor has not finalised this report yet.")
            amount = doc["report_fee"]
        reason = sandbox_gateway(body.method, body.account)
        row = db.execute(
            "INSERT INTO payments (appointment_id,patient_id,purpose,amount,status,method,reference,failure_reason,idempotency_key) "
            "VALUES (%s,%s,%s,%s,%s,%s,%s,%s,%s) RETURNING *",
            (appt["id"], user["id"], body.purpose, amount, "failed" if reason else "success", body.method,
             "SBX-" + secrets.token_hex(5).upper(), reason, body.idempotency_key)).fetchone()
        if reason:
            notify(db, user["id"], "Payment failed", f"{reason} No money was taken.", "/visits")
        elif body.purpose == "consultation":
            db.execute("UPDATE appointments SET status='confirmed', hold_expires_at=NULL WHERE id=%s", (appt["id"],))
            notify(db, user["id"], "Appointment confirmed", f"Payment of ₹{amount} received.", "/visits")
            notify(db, appt["doctor_id"], "New appointment", f"{user['name']} booked a visit.", "/")
        else:
            notify(db, user["id"], "Report unlocked", "Your medical report is ready to read.", f"/report/{appt['id']}")
    return row

@router.get("/appointments")
def appointments(user=Depends(security.current_user)):
    column = "a.patient_id" if user["role"] == "patient" else "a.doctor_id"
    with tx() as db:
        expire_holds(db)
        rows = db.execute(f"""
          SELECT a.*, du.name AS doctor_name, d.specialty, d.fee, d.report_fee, d.hospital,
            pu.name AS patient_name, pu.language AS patient_language,
            r.status AS report_status,
            EXISTS (SELECT 1 FROM payments p WHERE p.appointment_id=a.id AND p.purpose='report' AND p.status='success') AS report_paid,
            (SELECT stars FROM ratings g WHERE g.appointment_id=a.id) AS my_rating
          FROM appointments a
          JOIN users du ON du.id=a.doctor_id JOIN doctors d ON d.user_id=a.doctor_id
          JOIN users pu ON pu.id=a.patient_id LEFT JOIN reports r ON r.appointment_id=a.id
          WHERE {column}=%s ORDER BY a.starts_at DESC""", (user["id"],)).fetchall()
        for row in rows:
            row["symptoms"] = security.decrypt(row.pop("symptoms_enc"))
            intake = security.decrypt(row.pop("intake_enc"))
            row["intake"] = json.loads(intake) if intake else None
            row["cancel_reason"] = security.decrypt(row.pop("cancel_reason_enc"))
            row["cancel_until"] = row["created_at"] + timedelta(hours=config.CANCEL_HOURS)
            person = records.view(db, row["profile_id"]) if row["profile_id"] else None
            if person:
                row["patient_name"] = person["name"]
            if user["role"] == "doctor":
                row["profile"] = person
                if person:
                    row["birth_year"], row["allergies"] = person["birth_year"], person["allergies"]
                if row["status"] == "pending_payment":
                    row["symptoms"], row["intake"] = "", None
            # Patients must not learn about drafts; to them a report exists only once finalised.
            elif row["report_status"] != "finalized":
                row["report_status"] = None
    return rows

@router.post("/appointments/{appointment_id}/cancel")
def cancel(appointment_id: int, body: Cancel | None = None, user=Depends(security.current_user)):
    with tx() as db:
        appt = own_appointment(db, appointment_id, user)
        if appt["status"] not in ("pending_payment", "confirmed"):
            raise HTTPException(409, "This appointment can no longer be cancelled.")
        if user["role"] == "patient" and appt["status"] == "confirmed" and appt["starts_at"] < datetime.now(config.IST):
            raise HTTPException(409, "The visit time has passed. Contact the doctor.")
        if db.execute("SELECT 1 FROM reports WHERE appointment_id=%s", (appointment_id,)).fetchone():
            raise HTTPException(409, "A report has been started for this visit.")
        reason = ""
        if user["role"] == "doctor":
            if appt["created_at"] + timedelta(hours=config.CANCEL_HOURS) < datetime.now(config.IST):
                raise HTTPException(409, f"A doctor can cancel only within {config.CANCEL_HOURS} hours of the booking. "
                                         "Offer a video consultation or contact the patient.")
            body = body or Cancel()
            if body.category not in REASONS or len(body.detail.split()) < 3:
                raise HTTPException(400, "Choose a reason and explain it in at least three words.")
            reason = f"{body.category}: {body.detail.strip()}"
        db.execute("UPDATE appointments SET status='cancelled', cancel_reason_enc=%s WHERE id=%s",
                   (security.encrypt(reason), appointment_id))
        refunded = db.execute("UPDATE payments SET status='refunded' WHERE appointment_id=%s AND status='success' RETURNING amount",
                              (appointment_id,)).fetchone()
        by_patient = user["role"] == "patient"
        other = appt["doctor_id"] if by_patient else appt["patient_id"]
        notify(db, other, "Appointment cancelled",
               f"{user['name']} cancelled the visit." + (f" Reason: {reason}" if reason else ""),
               "/" if by_patient else "/visits")
        if refunded:
            notify(db, appt["patient_id"], "Refund started", f"₹{refunded['amount']} (sandbox) will be returned.", "/visits")
    return {"cancelled": True, "refunded": bool(refunded)}

@router.post("/appointments/{appointment_id}/suggest-video")
def suggest_video(appointment_id: int, body: VideoSuggestion, user=Depends(security.doctor)):
    with tx() as db:
        appt = own_appointment(db, appointment_id, user)
        if appt["status"] not in ("confirmed", "completed"):
            raise HTTPException(409, "Video calls are available for confirmed visits.")
        db.execute("UPDATE appointments SET video_suggested=TRUE, video_note=%s WHERE id=%s", (body.note, appointment_id))
        notify(db, appt["patient_id"], "Video consultation suggested",
               body.note or f"{user['name']} suggests a video call.", f"/call/{appointment_id}")
    return {"suggested": True}

@router.post("/appointments/{appointment_id}/rating")
def rate(appointment_id: int, body: Rating, user=Depends(security.patient)):
    with tx() as db:
        appt = own_appointment(db, appointment_id, user)
        if appt["status"] != "completed":
            raise HTTPException(409, "You can rate a doctor after the consultation.")
        db.execute(
            "INSERT INTO ratings (appointment_id,patient_id,doctor_id,stars,comment) VALUES (%s,%s,%s,%s,%s) "
            "ON CONFLICT (appointment_id) DO UPDATE SET stars=EXCLUDED.stars, comment=EXCLUDED.comment",
            (appointment_id, user["id"], appt["doctor_id"], body.stars, body.comment))
    return {"saved": True}

def callable_appointment(db, appointment_id: int, user: dict) -> dict:
    appt = own_appointment(db, appointment_id, user)
    if appt["status"] not in ("confirmed", "completed") or not (appt["mode"] == "video" or appt["video_suggested"]):
        raise HTTPException(403, "Video is not enabled for this appointment.")
    return appt

@router.post("/appointments/{appointment_id}/signals")
def send_signal(appointment_id: int, body: Signal, user=Depends(security.current_user)):
    """Passes WebRTC set-up messages between the two participants. Audio and video go peer to peer."""
    if len(json.dumps(body.payload)) > 20000:
        raise HTTPException(413, "Call set-up message is too large.")
    with tx() as db:
        appt = callable_appointment(db, appointment_id, user)
        db.execute("DELETE FROM signals WHERE created_at < now() - interval '10 minutes'")
        if body.kind == "hello":
            db.execute("DELETE FROM signals WHERE appointment_id=%s AND sender_id=%s", (appointment_id, user["id"]))
            other = appt["doctor_id"] if user["role"] == "patient" else appt["patient_id"]
            notify(db, other, "Video call waiting", f"{user['name']} has joined the call.", f"/call/{appointment_id}")
        db.execute("INSERT INTO signals (appointment_id,sender_id,kind,payload) VALUES (%s,%s,%s,%s::jsonb)",
                   (appointment_id, user["id"], body.kind, json.dumps(body.payload)))
    return {"sent": True}

@router.get("/appointments/{appointment_id}/signals")
def read_signals(appointment_id: int, after: int = 0, user=Depends(security.current_user)):
    with tx() as db:
        callable_appointment(db, appointment_id, user)
        return db.execute(
            "SELECT id, kind, payload FROM signals WHERE appointment_id=%s AND sender_id<>%s AND id>%s "
            "AND created_at > now() - interval '2 minutes' ORDER BY id", (appointment_id, user["id"], after)).fetchall()

@router.get("/patients")
def patient_records(user=Depends(security.doctor)):
    """One entry per person (family profile) who has a paid booking with this doctor."""
    with tx() as db:
        rows = db.execute("""
          SELECT a.profile_id, u.id AS patient_id, u.phone, u.language,
            COUNT(a.id) AS visits, MAX(a.starts_at) AS last_visit
          FROM appointments a JOIN users u ON u.id=a.patient_id
          WHERE a.doctor_id=%s AND a.status IN ('confirmed','completed') AND a.profile_id IS NOT NULL
          GROUP BY a.profile_id, u.id ORDER BY last_visit DESC""", (user["id"],)).fetchall()
        result = []
        for row in rows:
            person = records.view(db, row["profile_id"])
            result.append({**person, "patient_id": row["patient_id"], "language": row["language"],
                           "phone": row["phone"] or person["emergency_contact"], "visits": row["visits"]})
    return result
