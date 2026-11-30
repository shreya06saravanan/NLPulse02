"""Sample data for the demo. Every person and hospital below is fictional."""
import json
import secrets
from datetime import datetime, timedelta

from . import config, knowledge, records, security
from .db import tx

WEEK = [0, 1, 2, 3, 4, 5, 6]
DOCTORS = [
    # name, specialty, qualifications, years, fee, languages, rating stars
    ("Dr. Ananya Rao", "General Medicine", "MBBS, MD (Internal Medicine)", 11, 500, ["en", "kn", "hi"], [5, 5, 4, 5]),
    ("Dr. Imran Sheikh", "Cardiology", "MBBS, MD, DM (Cardiology)", 16, 900, ["en", "hi", "te"], [5, 4, 5]),
    ("Dr. Kavitha Subramanian", "Dermatology", "MBBS, MD (Dermatology)", 8, 600, ["en", "ta", "kn"], [4, 5, 4]),
    ("Dr. Suresh Reddy", "Orthopaedics", "MBBS, MS (Orthopaedics)", 14, 700, ["en", "te", "hi"], [4, 4]),
    ("Dr. Meera Nair", "Paediatrics", "MBBS, DCH, DNB (Paediatrics)", 9, 550, ["en", "ml", "ta"], [5, 5]),
    ("Dr. Priya Kulkarni", "Gynaecology", "MBBS, MS (Obstetrics and Gynaecology)", 12, 750, ["en", "hi", "mr", "kn"], [5, 4]),
    ("Dr. Arjun Hegde", "Pulmonology", "MBBS, MD (Respiratory Medicine)", 7, 650, ["en", "kn"], [4, 4]),
    ("Dr. Farah Ali", "Neurology", "MBBS, MD, DM (Neurology)", 13, 950, ["en", "hi"], [5]),
]

def add_user(db, role, name, email, language="en", birth_year=None, allergies="", password=None):
    return db.execute(
        "INSERT INTO users (role,name,email,password_hash,phone,language,birth_year,allergies_enc,terms_version) "
        "VALUES (%s,%s,%s,%s,'',%s,%s,%s,%s) RETURNING id",
        (role, name, email, security.hash_password(password or secrets.token_urlsafe(16)), language, birth_year,
         security.encrypt(allergies), config.TERMS_VERSION)).fetchone()["id"]

def add_visit(db, patient, doctor, starts, status, symptoms, mode="in_person", intake=None):
    profile = db.execute("SELECT active_profile FROM users WHERE id=%s", (patient,)).fetchone()["active_profile"]
    appt = db.execute("INSERT INTO appointments (patient_id,doctor_id,starts_at,mode,status,symptoms_enc,intake_enc,profile_id) "
                      "VALUES (%s,%s,%s,%s,%s,%s,%s,%s) RETURNING id",
                      (patient, doctor, starts, mode, status, security.encrypt(symptoms),
                       security.encrypt(json.dumps(intake, ensure_ascii=False)) if intake else "", profile)).fetchone()["id"]
    fee = db.execute("SELECT fee FROM doctors WHERE user_id=%s", (doctor,)).fetchone()["fee"]
    db.execute("INSERT INTO payments (appointment_id,patient_id,purpose,amount,status,method,reference,idempotency_key) "
               "VALUES (%s,%s,'consultation',%s,'success','upi','SBX-SEED',%s)", (appt, patient, fee, f"seed-{appt}"))
    return appt

def add_person(db, user_id, data, active=True, history=None):
    profile_id = records.add_profile(db, user_id, data)
    if history:
        records.save(db, profile_id, {**records.raw(db, profile_id), "history": history})
    if active:
        db.execute("UPDATE users SET active_profile=%s WHERE id=%s", (profile_id, user_id))

COUGH = {"lang": "hi", "words": ["मुझे पांच दिन से खांसी है"], "symptoms": ["cough"], "denied": [], "amount": 5,
         "unit": "day", "severity": "moderate", "device": None}

def seed() -> None:
    with tx() as db:
        db.execute("SELECT pg_advisory_xact_lock(7411)")
        if db.execute("SELECT 1 FROM videos LIMIT 1").fetchone():
            return
        for topic, title, url, source in knowledge.SEED_VIDEOS:
            db.execute("INSERT INTO videos (topic,title,url,source) VALUES (%s,%s,%s,%s)", (topic, title, url, source))
        if not config.DEMO_MODE:
            return
        ids = []
        for index, (name, specialty, quals, years, fee, languages, _) in enumerate(DOCTORS):
            email = "doctor@demo.nlpulse.app" if index == 0 else f"doctor{index}@demo.nlpulse.app"
            uid = add_user(db, "doctor", name, email, "kn" if index == 0 else "en")
            ids.append(uid)
            db.execute("INSERT INTO doctors (user_id,specialty,qualifications,experience_years,fee,report_fee,achievements,"
                       "languages,hospital,city,registration_no,verified) VALUES (%s,%s,%s,%s,%s,99,%s,%s::jsonb,%s,'Bengaluru',%s,TRUE)",
                       (uid, specialty, quals, years, fee, "Sample profile for demonstration.", json.dumps(languages),
                        "Sample City Hospital", f"DEMO-{1000 + index}"))
            for day in WEEK:
                db.execute("INSERT INTO availability VALUES (%s,%s,600,1200,30)", (uid, day))
        patient = add_user(db, "patient", "Ravi Kumar", "patient@demo.nlpulse.app", "en", 1988, "Penicillin")
        today = datetime.now(config.IST).replace(minute=0, second=0, microsecond=0)
        add_person(db, patient, {"name": "Ravi Kumar", "birth_year": 1988, "gender": "Male", "blood_group": "O+",
                                 "height": "172 cm", "weight": "74 kg", "allergies": "Penicillin"},
                   history=[{"date": (today - timedelta(days=9)).date().isoformat(), "doctor": "Dr. Ananya Rao",
                             "diagnosis": "Viral fever (sample report).", "advice": "", "appointment_id": 0,
                             "medicines": [{"name": "Paracetamol", "dose": "500 mg",
                                            "until": (today - timedelta(days=6)).date().isoformat()}]}])
        add_person(db, patient, {"name": "Lakshmi Kumar", "relation": "Mother", "birth_year": 1958, "gender": "Female",
                                 "blood_group": "B+", "conditions": "Type 2 diabetes, Hypertension",
                                 "disabilities": "Difficulty walking long distances", "medications": "Metformin 500 mg",
                                 "allergies": "Sulfa"}, active=False)
        past = add_visit(db, patient, ids[0], (today - timedelta(days=9)).replace(hour=11), "completed",
                         "Fever and body ache for two days.")
        content = {"conditions": "Fever with body ache for two days. No breathing difficulty.",
                   "diagnosis": "Viral fever (sample report).",
                   "medicines": [{"name": "Paracetamol", "dose": "500 mg", "frequency": "Three times a day",
                                  "duration": "3 days", "instructions": "After food, only while feverish"}],
                   "pharmacy": "Any registered pharmacy.", "advice": "Rest and drink plenty of fluids.",
                   "follow_up": "Return if fever continues beyond three days."}
        db.execute("INSERT INTO reports (appointment_id,doctor_id,patient_id,status,content_enc,finalized_at) "
                   "VALUES (%s,%s,%s,'finalized',%s,now())", (past, ids[0], patient, security.encrypt(json.dumps(content))))
        for days, doctor, hour, mode, symptoms in ((1, 0, 11, "video", "Cough for five days, worse at night."),
                                                   (3, 1, 16, "in_person", "Occasional chest discomfort while climbing stairs.")):
            add_visit(db, patient, ids[doctor], (today + timedelta(days=days)).replace(hour=hour), "confirmed", symptoms, mode,
                      COUGH if days == 1 else None)
        db.execute("INSERT INTO favourites VALUES (%s,%s)", (patient, ids[0]))
        db.execute("INSERT INTO recommendations (doctor_id,patient_id,title,url,note) VALUES (%s,%s,%s,%s,%s)",
                   (ids[0], patient, "Effective ways to prevent high blood pressure",
                    "https://www.youtube.com/watch?v=5QhrSZD_Wi4", "Watch before your next visit."))
        db.execute("INSERT INTO notifications (user_id,title,body,link) VALUES (%s,'Your report is ready',%s,%s)",
                   (patient, "Dr. Ananya Rao finalised your report.", f"/report/{past}"))
        # Star-only sample ratings, attached to hidden past visits of a second fictional patient.
        sample = add_user(db, "patient", "Sample Patient", "sample@demo.nlpulse.app", "en", 1995)
        add_person(db, sample, {"name": "Sample Patient", "birth_year": 1995})
        for index, (*_, stars) in enumerate(DOCTORS):
            for n, value in enumerate(stars):
                visit = add_visit(db, sample, ids[index], (today - timedelta(days=20 + n)).replace(hour=10 + index % 8), "completed", "")
                db.execute("INSERT INTO ratings (appointment_id,patient_id,doctor_id,stars) VALUES (%s,%s,%s,%s)",
                           (visit, sample, ids[index], value))
