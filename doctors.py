"""Doctor discovery, profiles, free slots, favourites and the doctor's own practice settings."""
import json
from datetime import date, datetime, time, timedelta

from fastapi import APIRouter, Depends, HTTPException
from pydantic import BaseModel, Field

from .. import config, security
from ..db import tx

router = APIRouter(prefix="/api", tags=["Doctors"])

SELECT_DOCTOR = """
SELECT u.id, u.name, d.*,
  (SELECT ROUND(AVG(stars), 1)::float FROM ratings r WHERE r.doctor_id = u.id) AS rating,
  (SELECT COUNT(*) FROM ratings r WHERE r.doctor_id = u.id) AS rating_count
FROM doctors d JOIN users u ON u.id = d.user_id
"""

class Day(BaseModel):
    weekday: int = Field(ge=0, le=6)
    start_min: int = Field(ge=0, le=1439)
    end_min: int = Field(ge=1, le=1440)
    slot_minutes: int = Field(default=30, ge=10, le=120)

class Practice(BaseModel):
    specialty: str = Field(min_length=2, max_length=60)
    qualifications: str = Field(max_length=300)
    experience_years: int = Field(ge=0, le=70)
    fee: int = Field(ge=0, le=100000)
    report_fee: int = Field(ge=0, le=10000)
    achievements: str = Field(default="", max_length=600)
    languages: list[str] = Field(min_length=1, max_length=10)
    hospital: str = Field(default="", max_length=120)
    city: str = Field(default="", max_length=60)
    accepting: bool = True
    availability: list[Day] = Field(max_length=7)

def free_slots(db, doctor_id: int, day: date) -> list[str]:
    hours = db.execute("SELECT * FROM availability WHERE doctor_id=%s AND weekday=%s",
                       (doctor_id, day.weekday())).fetchone()
    if not hours:
        return []
    start_of_day = datetime.combine(day, time(), config.IST)
    taken = db.execute(
        "SELECT starts_at FROM appointments WHERE doctor_id=%s AND starts_at >= %s AND starts_at < %s "
        "AND status <> 'cancelled' AND NOT (status='pending_payment' AND hold_expires_at < now())",
        (doctor_id, start_of_day, start_of_day + timedelta(days=1))).fetchall()
    busy = {row["starts_at"].astimezone(config.IST) for row in taken}
    soonest = datetime.now(config.IST) + timedelta(minutes=15)
    slots = []
    for minute in range(hours["start_min"], hours["end_min"] - hours["slot_minutes"] + 1, hours["slot_minutes"]):
        slot = start_of_day + timedelta(minutes=minute)
        if slot > soonest and slot not in busy:
            slots.append(slot.isoformat())
    return slots

@router.get("/doctors")
def list_doctors(q: str = "", specialty: str = "", language: str = "", user=Depends(security.optional_user)):
    with tx() as db:
        rows = db.execute(SELECT_DOCTOR + " WHERE d.verified ORDER BY rating DESC NULLS LAST, d.experience_years DESC").fetchall()
        favourites, visits = set(), {}
        if user and user["role"] == "patient":
            favourites = {r["doctor_id"] for r in db.execute(
                "SELECT doctor_id FROM favourites WHERE patient_id=%s", (user["id"],)).fetchall()}
            visits = {r["doctor_id"]: r["n"] for r in db.execute(
                "SELECT doctor_id, COUNT(*) AS n FROM appointments WHERE patient_id=%s AND status='completed' GROUP BY doctor_id",
                (user["id"],)).fetchall()}
    needle = q.lower().strip()
    result = []
    for row in rows:
        if specialty and row["specialty"] != specialty:
            continue
        if language and language not in row["languages"]:
            continue
        if needle and needle not in f"{row['name']} {row['specialty']} {row['hospital']} {row['city']}".lower():
            continue
        result.append({**row, "favourite": row["id"] in favourites, "visits": visits.get(row["id"], 0)})
    return result

@router.get("/doctors/{doctor_id}")
def doctor_detail(doctor_id: int):
    with tx() as db:
        row = db.execute(SELECT_DOCTOR + " WHERE u.id=%s", (doctor_id,)).fetchone()
        if not row:
            raise HTTPException(404, "Doctor not found.")
        row["reviews"] = db.execute(
            "SELECT stars, comment, created_at FROM ratings WHERE doctor_id=%s AND comment <> '' ORDER BY created_at DESC LIMIT 10",
            (doctor_id,)).fetchall()
    return row

@router.get("/doctors/{doctor_id}/slots")
def slots(doctor_id: int, day: str):
    try:
        wanted = date.fromisoformat(day)
    except ValueError:
        raise HTTPException(400, "Use a date like 2026-12-01.")
    with tx() as db:
        doc = db.execute("SELECT accepting, verified FROM doctors WHERE user_id=%s", (doctor_id,)).fetchone()
        if not doc:
            raise HTTPException(404, "Doctor not found.")
        if not (doc["accepting"] and doc["verified"]):
            return {"available": False, "slots": [], "reason": "This doctor is not taking bookings right now."}
        found = free_slots(db, doctor_id, wanted)
    return {"available": True, "slots": found, "reason": "" if found else "No free times on this day."}

@router.post("/doctors/{doctor_id}/favourite")
def toggle_favourite(doctor_id: int, user=Depends(security.patient)):
    with tx() as db:
        removed = db.execute("DELETE FROM favourites WHERE patient_id=%s AND doctor_id=%s RETURNING 1",
                             (user["id"], doctor_id)).fetchone()
        if not removed:
            if not db.execute("SELECT 1 FROM doctors WHERE user_id=%s", (doctor_id,)).fetchone():
                raise HTTPException(404, "Doctor not found.")
            db.execute("INSERT INTO favourites VALUES (%s,%s)", (user["id"], doctor_id))
    return {"favourite": not removed}

@router.get("/practice")
def my_practice(user=Depends(security.doctor)):
    with tx() as db:
        row = db.execute(SELECT_DOCTOR + " WHERE u.id=%s", (user["id"],)).fetchone()
        row["availability"] = db.execute(
            "SELECT weekday,start_min,end_min,slot_minutes FROM availability WHERE doctor_id=%s ORDER BY weekday",
            (user["id"],)).fetchall()
    return row

@router.put("/practice")
def update_practice(body: Practice, user=Depends(security.doctor)):
    if any(d.end_min <= d.start_min for d in body.availability):
        raise HTTPException(400, "Closing time must be after opening time.")
    if len({d.weekday for d in body.availability}) != len(body.availability):
        raise HTTPException(400, "Each weekday can appear once.")
    with tx() as db:
        current = db.execute("SELECT qualifications, specialty, verified FROM doctors WHERE user_id=%s", (user["id"],)).fetchone()
        # Changing credentials removes the verified badge until they are checked again.
        keep_verified = current["verified"] and (current["qualifications"], current["specialty"]) == (body.qualifications, body.specialty)
        db.execute(
            "UPDATE doctors SET specialty=%s, qualifications=%s, experience_years=%s, fee=%s, report_fee=%s, "
            "achievements=%s, languages=%s::jsonb, hospital=%s, city=%s, accepting=%s, verified=%s WHERE user_id=%s",
            (body.specialty, body.qualifications, body.experience_years, body.fee, body.report_fee, body.achievements,
             json.dumps(body.languages), body.hospital, body.city, body.accepting, keep_verified, user["id"]))
        db.execute("DELETE FROM availability WHERE doctor_id=%s", (user["id"],))
        for d in body.availability:
            db.execute("INSERT INTO availability VALUES (%s,%s,%s,%s,%s)",
                       (user["id"], d.weekday, d.start_min, d.end_min, d.slot_minutes))
    return my_practice(user)
