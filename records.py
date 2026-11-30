"""Patient health records: what each family profile holds, and the view doctors see."""
import json
from datetime import datetime, timedelta

from fastapi import HTTPException

from . import config, security

BLANK = {"name": "", "relation": "Self", "birth_year": None, "gender": "", "blood_group": "", "height": "", "weight": "",
         "conditions": [], "disabilities": "", "medications": "", "allergies": "", "past": "", "pregnant": False,
         "emergency_contact": "", "history": []}
FIELDS = [name for name in BLANK if name != "history"]  # history is written only by finalised reports

def today() -> str:
    return datetime.now(config.IST).date().isoformat()

def condition(name: str, source: str = "Told by patient") -> dict:
    return {"name": name[:1].upper() + name[1:], "status": "ongoing", "since": today(), "source": source}

def clean(data: dict) -> dict:
    """Keep only known fields with sensible types and sizes."""
    result = {}
    for key, value in data.items():
        if key not in FIELDS or value is None and key != "birth_year":
            continue
        if key == "conditions":
            if isinstance(value, str):
                value = [condition(x.strip()[:120]) for x in value.split(",") if x.strip().lower() not in ("", "no", "none")]
            result[key] = [{k: str(c.get(k, ""))[:120] for k in ("name", "status", "since", "source")}
                           for c in value[:50] if isinstance(c, dict) and c.get("name")]
        elif key == "birth_year":
            if value is not None and not (isinstance(value, int) and 1900 <= value <= datetime.now(config.IST).year):
                raise HTTPException(400, "Enter a valid year of birth.")
            result[key] = value
        elif key == "pregnant":
            result[key] = bool(value)
        else:
            result[key] = str(value).strip()[:500]
    return result

def add_profile(db, user_id: int, data: dict) -> int:
    record = {**BLANK, **clean(data)}
    return db.execute("INSERT INTO profiles (user_id, data_enc) VALUES (%s,%s) RETURNING id",
                      (user_id, security.encrypt(json.dumps(record, ensure_ascii=False)))).fetchone()["id"]

def save(db, profile_id: int, record: dict) -> None:
    db.execute("UPDATE profiles SET data_enc=%s, updated_at=now() WHERE id=%s",
               (security.encrypt(json.dumps(record, ensure_ascii=False)), profile_id))

def raw(db, profile_id: int) -> dict:
    row = db.execute("SELECT * FROM profiles WHERE id=%s", (profile_id,)).fetchone()
    if not row:
        raise HTTPException(404, "Profile not found.")
    return {**BLANK, **json.loads(security.decrypt(row["data_enc"]))}

def view(db, profile_id: int) -> dict:
    """The record plus what a doctor needs to prescribe safely. Report medicines drop off when their course ends."""
    p = raw(db, profile_id)
    current = [f"{m['name']} {m['dose']}" for h in p["history"] for m in h["medicines"]
               if not m["until"] or m["until"] >= today()]
    return {**p, "id": profile_id,
            "age": datetime.now(config.IST).year - p["birth_year"] if p["birth_year"] else None,
            "current_medicines": ", ".join(x for x in [p["medications"], *current] if x),
            "ailments": [c for c in p["conditions"] if c["status"] == "ongoing"],
            "recent": p["history"][-1] if p["history"] else None}

def end_date(duration: str) -> str:
    digits = "".join(ch if ch.isdigit() else " " for ch in duration).split()
    if not digits:
        return ""
    unit = 30 if "month" in duration.lower() else 7 if "week" in duration.lower() else 1
    return (datetime.now(config.IST).date() + timedelta(days=min(int(digits[0]) * unit, 3650))).isoformat()

def from_report(db, profile_id: int, doctor_name: str, appointment_id: int, content: dict, ongoing: bool) -> None:
    """The patient's record updates itself from an approved report."""
    record = raw(db, profile_id)
    record["history"].append({
        "date": today(), "doctor": doctor_name, "diagnosis": content["diagnosis"], "advice": content["follow_up"],
        "appointment_id": appointment_id,
        "medicines": [{"name": m["name"], "dose": m["dose"], "until": end_date(m["duration"])} for m in content["medicines"]]})
    if ongoing and not any(c["name"].lower() == content["diagnosis"].lower() for c in record["conditions"]):
        record["conditions"].append(condition(content["diagnosis"], doctor_name))
    save(db, profile_id, record)
