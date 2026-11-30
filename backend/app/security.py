"""Password hashing, signed sessions, field encryption, role checks and rate limiting."""
import base64
import hashlib
import hmac
import os
import secrets
import time
from collections import defaultdict, deque
from pathlib import Path

import jwt
from cryptography.fernet import Fernet
from fastapi import Depends, HTTPException, Request

from . import config
from .db import tx

def _stored_secret(name: str, env_name: str, make) -> str:
    """Use the environment value if given; otherwise generate one once and keep it on the data volume."""
    if os.getenv(env_name):
        return os.environ[env_name]
    path = Path(config.DATA_DIR) / name
    if not path.exists():
        path.parent.mkdir(parents=True, exist_ok=True)
        path.write_text(make())
        path.chmod(0o600)
    return path.read_text().strip()

JWT_SECRET = _stored_secret("jwt.key", "JWT_SECRET", lambda: secrets.token_urlsafe(48))
_fernet = Fernet(_stored_secret("field.key", "ENCRYPTION_KEY", lambda: Fernet.generate_key().decode()).encode())

def encrypt(text: str) -> str:
    return _fernet.encrypt(text.encode()).decode() if text else ""

def decrypt(token: str) -> str:
    return _fernet.decrypt(token.encode()).decode() if token else ""

def hash_password(password: str) -> str:
    salt = os.urandom(16)
    digest = hashlib.scrypt(password.encode(), salt=salt, n=2**14, r=8, p=1)
    return base64.b64encode(salt + digest).decode()

def check_password(password: str, stored: str) -> bool:
    raw = base64.b64decode(stored)
    digest = hashlib.scrypt(password.encode(), salt=raw[:16], n=2**14, r=8, p=1)
    return hmac.compare_digest(digest, raw[16:])

def make_token(user_id: int, role: str) -> str:
    return jwt.encode({"sub": str(user_id), "role": role, "exp": int(time.time()) + 12 * 3600},
                      JWT_SECRET, algorithm="HS256")

def optional_user(request: Request):
    header = request.headers.get("authorization", "")
    if not header.startswith("Bearer "):
        return None
    try:
        claims = jwt.decode(header[7:], JWT_SECRET, algorithms=["HS256"])
    except jwt.PyJWTError:
        return None
    with tx() as db:
        return db.execute("SELECT id, role, name, email, phone, language, birth_year, allergies_enc FROM users WHERE id=%s",
                          (int(claims["sub"]),)).fetchone()

def current_user(user=Depends(optional_user)):
    if not user:
        raise HTTPException(401, "Please sign in again.")
    return user

def patient(user=Depends(current_user)):
    if user["role"] != "patient":
        raise HTTPException(403, "This action is only for patients.")
    return user

def doctor(user=Depends(current_user)):
    if user["role"] != "doctor":
        raise HTTPException(403, "This action is only for doctors.")
    return user

_hits: dict[str, deque] = defaultdict(deque)

def rate_limit(request: Request, bucket: str, limit: int, window: int = 60) -> None:
    key = f"{bucket}:{request.client.host if request.client else '?'}"
    now, hits = time.time(), _hits[key]
    while hits and hits[0] < now - window:
        hits.popleft()
    if len(hits) >= limit:
        raise HTTPException(429, "Too many attempts. Wait a minute and try again.")
    hits.append(now)
