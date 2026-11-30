"""Family profiles, health records and saved voice-translation exchanges."""
import json

from fastapi import APIRouter, Depends, HTTPException
from pydantic import BaseModel, Field

from .. import records, security
from ..db import tx

router = APIRouter(prefix="/api", tags=["Patient details"])

class ProfileIn(BaseModel):
    name: str = Field(min_length=1, max_length=80)
    relation: str | None = None
    birth_year: int | None = None
    gender: str | None = None
    blood_group: str | None = None
    height: str | None = None
    weight: str | None = None
    conditions: list[dict] | None = None
    disabilities: str | None = None
    medications: str | None = None
    allergies: str | None = None
    past: str | None = None
    pregnant: bool | None = None
    emergency_contact: str | None = None

class ConditionStatus(BaseModel):
    index: int = Field(ge=0, le=60)
    status: str = Field(pattern="^(ongoing|recovered)$")

class Log(BaseModel):
    profile_id: int
    consent: bool
    who: str = Field(pattern="^(doctor|patient)$")
    text: str = Field(min_length=1, max_length=1000)
    source: str = Field(default="", max_length=60)
    translation: str = Field(default="", max_length=2000)
    confirmed: bool = False
    # "from" is a Python keyword, so the languages arrive under these names.
    lang_from: str = Field(max_length=5)
    lang_to: str = Field(max_length=5)

def owned(db, profile_id: int, user: dict) -> None:
    if not db.execute("SELECT 1 FROM profiles WHERE id=%s AND user_id=%s", (profile_id, user["id"])).fetchone():
        raise HTTPException(404, "Profile not found.")

def treats(db, profile_id: int, doctor: dict) -> None:
    if not db.execute("SELECT 1 FROM appointments WHERE profile_id=%s AND doctor_id=%s AND status IN ('confirmed','completed')",
                      (profile_id, doctor["id"])).fetchone():
        raise HTTPException(403, "This person is not your patient.")

@router.get("/profiles")
def list_profiles(user=Depends(security.patient)):
    with tx() as db:
        active = db.execute("SELECT active_profile FROM users WHERE id=%s", (user["id"],)).fetchone()["active_profile"]
        ids = db.execute("SELECT id FROM profiles WHERE user_id=%s ORDER BY id", (user["id"],)).fetchall()
        return {"active": active, "profiles": [records.view(db, row["id"]) for row in ids]}

@router.post("/profiles")
def create_profile(body: ProfileIn, user=Depends(security.patient)):
    with tx() as db:
        if len(db.execute("SELECT id FROM profiles WHERE user_id=%s", (user["id"],)).fetchall()) >= 10:
            raise HTTPException(409, "An account can hold up to ten profiles.")
        profile_id = records.add_profile(db, user["id"], body.model_dump())
        db.execute("UPDATE users SET active_profile=%s WHERE id=%s", (profile_id, user["id"]))
        return records.view(db, profile_id)

@router.put("/profiles/{profile_id}")
def update_profile(profile_id: int, body: ProfileIn, user=Depends(security.patient)):
    with tx() as db:
        owned(db, profile_id, user)
        changes = records.clean({k: v for k, v in body.model_dump().items() if v is not None})
        records.save(db, profile_id, {**records.raw(db, profile_id), **changes})
        return records.view(db, profile_id)

@router.post("/profiles/{profile_id}/activate")
def activate(profile_id: int, user=Depends(security.patient)):
    with tx() as db:
        owned(db, profile_id, user)
        db.execute("UPDATE users SET active_profile=%s WHERE id=%s", (profile_id, user["id"]))
    return {"active": profile_id}

@router.post("/profiles/{profile_id}/condition")
def set_condition(profile_id: int, body: ConditionStatus, user=Depends(security.doctor)):
    with tx() as db:
        treats(db, profile_id, user)
        record = records.raw(db, profile_id)
        if body.index >= len(record["conditions"]):
            raise HTTPException(404, "Condition not found.")
        record["conditions"][body.index]["status"] = body.status
        records.save(db, profile_id, record)
        return records.view(db, profile_id)

@router.post("/logs")
def add_log(body: Log, user=Depends(security.current_user)):
    if not body.consent:
        raise HTTPException(400, "Both people must agree before saving.")
    with tx() as db:
        (owned if user["role"] == "patient" else treats)(db, body.profile_id, user)
        data = body.model_dump(exclude={"profile_id", "consent"})
        return db.execute("INSERT INTO voice_logs (profile_id, saved_by, data_enc) VALUES (%s,%s,%s) RETURNING id",
                          (body.profile_id, user["id"], security.encrypt(json.dumps(data, ensure_ascii=False)))).fetchone()

@router.get("/logs")
def read_logs(profile: int, user=Depends(security.current_user)):
    """The patient sees every exchange for the profile; a doctor sees the ones they saved."""
    with tx() as db:
        if user["role"] == "patient":
            owned(db, profile, user)
            rows = db.execute("SELECT * FROM voice_logs WHERE profile_id=%s ORDER BY id DESC LIMIT 100", (profile,)).fetchall()
        else:
            treats(db, profile, user)
            rows = db.execute("SELECT * FROM voice_logs WHERE profile_id=%s AND saved_by=%s ORDER BY id DESC LIMIT 100",
                              (profile, user["id"])).fetchall()
    result = []
    for row in rows:
        data = json.loads(security.decrypt(row["data_enc"]))
        data["from"], data["to"] = data.pop("lang_from"), data.pop("lang_to")
        result.append({**data, "id": row["id"], "at": row["at"]})
    return result
