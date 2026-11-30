"""Registration, sign-in and the signed-in person's own profile."""
from fastapi import APIRouter, Depends, HTTPException, Request
from pydantic import BaseModel, Field

import hashlib
import secrets

from .. import config, records, security
from ..db import tx

router = APIRouter(prefix="/api", tags=["Accounts"])

class Register(BaseModel):
    role: str = Field(pattern="^(patient|doctor)$")
    name: str = Field(min_length=2, max_length=80)
    email: str = Field(pattern=r"^[^@\s]+@[^@\s]+\.[^@\s]+$", max_length=120)
    password: str = Field(min_length=8, max_length=100)
    phone: str = Field(default="", max_length=20)
    language: str = "en"
    birth_year: int | None = Field(default=None, ge=1900, le=2026)
    specialty: str = Field(default="General Medicine", max_length=60)
    registration_no: str = Field(default="", max_length=40)
    accept_terms: bool
    details: dict = {}

class VoiceRegister(BaseModel):
    name: str = Field(min_length=2, max_length=80)
    language: str = "en"
    birth_year: int = Field(ge=1900, le=2026)
    gender: str = Field(default="", max_length=20)
    conditions: str = Field(default="", max_length=300)
    disabilities: str = Field(default="", max_length=300)
    medications: str = Field(default="", max_length=300)
    allergies: str = Field(default="", max_length=300)
    consent: bool

class Resume(BaseModel):
    key: str = Field(min_length=20, max_length=100)

def key_hash(key: str) -> str:
    return hashlib.sha256(key.encode()).hexdigest()

def first_profile(db, user_id: int, data: dict) -> None:
    profile_id = records.add_profile(db, user_id, data)
    db.execute("UPDATE users SET active_profile=%s WHERE id=%s", (profile_id, user_id))

class Login(BaseModel):
    email: str = Field(max_length=120)
    password: str = Field(max_length=100)

class ProfileUpdate(BaseModel):
    name: str = Field(min_length=2, max_length=80)
    phone: str = Field(default="", max_length=20)
    language: str = "en"
    birth_year: int | None = Field(default=None, ge=1900, le=2026)
    allergies: str = Field(default="", max_length=300)  # health details now live in /profiles

def public_user(user: dict) -> dict:
    data = {k: user[k] for k in ("id", "role", "name", "email", "phone", "language", "birth_year")}
    data["allergies"] = security.decrypt(user["allergies_enc"])
    return data

def session_for(user: dict) -> dict:
    return {"token": security.make_token(user["id"], user["role"]), "user": public_user(user)}

@router.post("/auth/register")
def register(body: Register, request: Request):
    security.rate_limit(request, "register", 10)
    if not body.accept_terms:
        raise HTTPException(400, "Accept the terms and privacy notice to create an account.")
    if body.role == "doctor" and not body.registration_no.strip():
        raise HTTPException(400, "Doctors must give their medical registration number.")
    email = body.email.lower()
    with tx() as db:
        if db.execute("SELECT 1 FROM users WHERE email=%s", (email,)).fetchone():
            raise HTTPException(409, "An account with this email already exists. Sign in instead.")
        user = db.execute(
            "INSERT INTO users (role,name,email,password_hash,phone,language,birth_year,terms_version) "
            "VALUES (%s,%s,%s,%s,%s,%s,%s,%s) RETURNING *",
            (body.role, body.name.strip(), email, security.hash_password(body.password), body.phone,
             body.language, body.birth_year, config.TERMS_VERSION)).fetchone()
        if body.role == "doctor":
            db.execute("INSERT INTO doctors (user_id, specialty, registration_no) VALUES (%s,%s,%s)",
                       (user["id"], body.specialty, body.registration_no.strip()))
        else:
            first_profile(db, user["id"], {**body.details, "name": user["name"], "relation": "Self",
                                           "birth_year": body.birth_year})
    return session_for(user)

@router.post("/auth/voice-register")
def voice_register(body: VoiceRegister, request: Request):
    """An account made entirely by voice. It has no password: a random key stays on the person's device."""
    security.rate_limit(request, "register", 10)
    if not body.consent:
        raise HTTPException(400, "Your agreement is needed to create an account.")
    key = secrets.token_urlsafe(32)
    with tx() as db:
        user = db.execute(
            "INSERT INTO users (role,name,email,password_hash,phone,language,birth_year,terms_version,device_key_hash) "
            "VALUES ('patient',%s,%s,%s,'',%s,%s,%s,%s) RETURNING *",
            (body.name.strip(), f"voice-{secrets.token_hex(8)}@device.nlpulse.app",
             security.hash_password(secrets.token_urlsafe(32)), body.language, body.birth_year,
             config.TERMS_VERSION, key_hash(key))).fetchone()
        first_profile(db, user["id"], body.model_dump(exclude={"consent", "language"}))
    return {**session_for(user), "device_key": key}

@router.post("/auth/resume")
def resume(body: Resume, request: Request):
    security.rate_limit(request, "login", 20)
    with tx() as db:
        user = db.execute("SELECT * FROM users WHERE device_key_hash=%s", (key_hash(body.key),)).fetchone()
    if not user:
        raise HTTPException(401, "This voice account could not be opened on this device.")
    return session_for(user)

@router.post("/auth/login")
def login(body: Login, request: Request):
    security.rate_limit(request, "login", 20)
    with tx() as db:
        user = db.execute("SELECT * FROM users WHERE email=%s", (body.email.lower().strip(),)).fetchone()
    if not user or not security.check_password(body.password, user["password_hash"]):
        raise HTTPException(401, "Email or password is incorrect.")
    return session_for(user)

@router.post("/auth/demo/{role}")
def demo_login(role: str):
    """One-tap sample accounts so reviewers can try both sides. Disable with DEMO_MODE=false."""
    emails = {"patient": "patient@demo.nlpulse.app", "doctor": "doctor@demo.nlpulse.app"}
    if not config.DEMO_MODE or role not in emails:
        raise HTTPException(404, "Demo accounts are turned off.")
    with tx() as db:
        user = db.execute("SELECT * FROM users WHERE email=%s", (emails[role],)).fetchone()
    if not user:
        raise HTTPException(404, "Demo account not found.")
    return session_for(user)

@router.get("/me")
def me(user=Depends(security.current_user)):
    return public_user(user)

@router.put("/me")
def update_me(body: ProfileUpdate, user=Depends(security.current_user)):
    with tx() as db:
        row = db.execute(
            "UPDATE users SET name=%s, phone=%s, language=%s, birth_year=%s, allergies_enc=%s WHERE id=%s RETURNING *",
            (body.name.strip(), body.phone, body.language, body.birth_year,
             security.encrypt(body.allergies.strip()), user["id"])).fetchone()
    return public_user(row)
