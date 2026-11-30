"""Emergency help, module feedback, notifications and educational recommendations."""
import json
import math
import time
import urllib.parse
import urllib.request

from fastapi import APIRouter, Depends, HTTPException, Request
from pydantic import BaseModel, Field

from .. import config, security
from ..db import notify, tx

router = APIRouter(prefix="/api", tags=["Emergency, feedback and education"])
_places_cache: dict[tuple, tuple[float, list]] = {}

class EmergencyLog(BaseModel):
    transcript: str = Field(default="", max_length=500)
    lat: float | None = Field(default=None, ge=-90, le=90)
    lng: float | None = Field(default=None, ge=-180, le=180)

class Feedback(BaseModel):
    module: str = Field(pattern="^(emergency|consultation|guidance|translation)$")
    stars: int = Field(ge=1, le=5)
    comment: str = Field(default="", max_length=500)

class Recommend(BaseModel):
    patient_id: int
    title: str = Field(min_length=3, max_length=150)
    url: str = Field(pattern=r"^https://[^\s]+$", max_length=500)
    note: str = Field(default="", max_length=300)

class Video(BaseModel):
    topic: str = Field(min_length=3, max_length=60)
    title: str = Field(min_length=3, max_length=150)
    url: str = Field(pattern=r"^https://(www\.|m\.)?(youtube\.com|youtu\.be)/[^\s]+$", max_length=500)
    source: str = Field(min_length=2, max_length=80)

def km_between(lat1, lng1, lat2, lng2) -> float:
    a, b, c = math.radians(lat2 - lat1), math.radians(lng2 - lng1), math.radians
    h = math.sin(a / 2) ** 2 + math.cos(c(lat1)) * math.cos(c(lat2)) * math.sin(b / 2) ** 2
    return 12742 * math.asin(math.sqrt(h))

def fetch_places(lat: float, lng: float, radius: int) -> list[dict]:
    """Hospitals and ambulance stations from OpenStreetMap. No API key is needed."""
    around = f"(around:{radius},{lat},{lng})"
    query = f'[out:json][timeout:20];(nwr["amenity"="hospital"]{around};nwr["emergency"="ambulance_station"]{around};);out center tags 60;'
    request = urllib.request.Request(config.OVERPASS_URL, urllib.parse.urlencode({"data": query}).encode(),
                                     {"user-agent": "NLPulse-prototype/1.0"})
    with urllib.request.urlopen(request, timeout=22) as response:
        elements = json.load(response)["elements"]
    places = []
    for item in elements:
        tags = item.get("tags", {})
        point = item.get("center", item)
        if not tags.get("name") or "lat" not in point:
            continue
        phone = tags.get("phone") or tags.get("contact:phone") or tags.get("emergency:phone") or ""
        places.append({
            "name": tags["name"], "lat": point["lat"], "lng": point["lon"], "phone": phone.split(";")[0].strip(),
            "kind": "ambulance" if tags.get("emergency") == "ambulance_station" else "hospital",
            "emergency_dept": tags.get("emergency") == "yes",
            "km": round(km_between(lat, lng, point["lat"], point["lon"]), 1)})
    return sorted(places, key=lambda p: p["km"])[:20]

@router.get("/emergency/nearby")
def nearby(lat: float, lng: float, request: Request):
    """Open to everyone: nobody should need an account in an emergency."""
    security.rate_limit(request, "nearby", 20)
    if not (-90 <= lat <= 90 and -180 <= lng <= 180):
        raise HTTPException(400, "Location is not valid.")
    key = (round(lat, 3), round(lng, 3))
    cached = _places_cache.get(key)
    if cached and time.time() - cached[0] < 600:
        return {"places": cached[1]}
    try:
        places = fetch_places(lat, lng, 5000) or fetch_places(lat, lng, 20000)
    except Exception:
        raise HTTPException(503, "The map service is not responding. Call 108, or open the map search below.")
    if len(_places_cache) > 500:
        _places_cache.clear()
    _places_cache[key] = (time.time(), places)
    return {"places": places}

@router.post("/emergency/requests")
def log_emergency(body: EmergencyLog, request: Request):
    security.rate_limit(request, "sos", 20)
    with tx() as db:
        db.execute("INSERT INTO emergency_requests (transcript_enc,lat,lng) VALUES (%s,%s,%s)",
                   (security.encrypt(body.transcript), body.lat, body.lng))
    return {"logged": True}

@router.post("/feedback")
def feedback(body: Feedback, request: Request, user=Depends(security.optional_user)):
    security.rate_limit(request, "feedback", 20)
    with tx() as db:
        db.execute("INSERT INTO feedback (user_id,module,stars,comment) VALUES (%s,%s,%s,%s)",
                   (user["id"] if user else None, body.module, body.stars, body.comment))
    return {"saved": True}

@router.get("/notifications")
def notifications(user=Depends(security.current_user)):
    with tx() as db:
        # Remind both sides about visits in the next 24 hours, once per visit.
        column = "patient_id" if user["role"] == "patient" else "doctor_id"
        soon = db.execute(
            f"SELECT a.id FROM appointments a WHERE a.{column}=%s AND status='confirmed' AND starts_at BETWEEN now() AND now() + interval '24 hours' "
            "AND NOT EXISTS (SELECT 1 FROM notifications n WHERE n.user_id=%s AND n.link='/visits?reminder=' || a.id)",
            (user["id"], user["id"])).fetchall()
        for row in soon:
            notify(db, user["id"], "Appointment reminder", "You have a visit in the next 24 hours.", f"/visits?reminder={row['id']}")
        return db.execute("SELECT * FROM notifications WHERE user_id=%s ORDER BY id DESC LIMIT 30", (user["id"],)).fetchall()

@router.post("/notifications/read")
def mark_read(user=Depends(security.current_user)):
    with tx() as db:
        db.execute("UPDATE notifications SET read_at=now() WHERE user_id=%s AND read_at IS NULL", (user["id"],))
    return {"read": True}

@router.get("/videos")
def videos():
    with tx() as db:
        return db.execute("SELECT id,topic,title,url,source FROM videos ORDER BY topic, id").fetchall()

@router.post("/videos")
def add_video(body: Video, user=Depends(security.doctor)):
    with tx() as db:
        if not db.execute("SELECT verified FROM doctors WHERE user_id=%s", (user["id"],)).fetchone()["verified"]:
            raise HTTPException(403, "Only verified doctors can add to the video library.")
        return db.execute("INSERT INTO videos (topic,title,url,source,added_by) VALUES (%s,%s,%s,%s,%s) RETURNING id",
                          (body.topic.lower(), body.title, body.url, body.source, user["id"])).fetchone()

@router.get("/recommendations")
def recommendations(user=Depends(security.current_user)):
    column = "patient_id" if user["role"] == "patient" else "doctor_id"
    with tx() as db:
        return db.execute(
            f"SELECT r.*, d.name AS doctor_name, p.name AS patient_name FROM recommendations r "
            f"JOIN users d ON d.id=r.doctor_id JOIN users p ON p.id=r.patient_id WHERE r.{column}=%s ORDER BY r.id DESC",
            (user["id"],)).fetchall()

@router.post("/recommendations")
def recommend(body: Recommend, user=Depends(security.doctor)):
    with tx() as db:
        if not db.execute("SELECT 1 FROM appointments WHERE doctor_id=%s AND patient_id=%s AND status IN ('confirmed','completed')",
                          (user["id"], body.patient_id)).fetchone():
            raise HTTPException(403, "You can recommend resources only to your own patients.")
        row = db.execute("INSERT INTO recommendations (doctor_id,patient_id,title,url,note) VALUES (%s,%s,%s,%s,%s) RETURNING id",
                         (user["id"], body.patient_id, body.title, body.url, body.note)).fetchone()
        notify(db, body.patient_id, "Your doctor shared a resource", body.title, "/")
    return row
