"""End-to-end scenarios against a running app:  python tests/e2e.py [http://localhost:3000]
Uses only the standard library. It creates new accounts and bookings, so run it on demo data."""
import json
import sys
import time
import urllib.error
import urllib.parse
import urllib.request
from datetime import date, timedelta

BASE = sys.argv[1] if len(sys.argv) > 1 else "http://localhost:3000"
OPENER = urllib.request.build_opener(urllib.request.ProxyHandler({}))
passed, failed = 0, []

def call(method, path, body=None, token=None):
    headers = {"content-type": "application/json"}
    if token:
        headers["authorization"] = f"Bearer {token}"
    request = urllib.request.Request(BASE + "/api" + path, json.dumps(body).encode() if body is not None else None,
                                     headers, method=method)
    try:
        with OPENER.open(request, timeout=40) as response:
            return response.status, json.load(response)
    except urllib.error.HTTPError as error:
        raw = error.read()
        try:
            return error.code, json.loads(raw)
        except ValueError:
            return error.code, {"detail": raw.decode()[:200]}

def check(name, condition, info=""):
    global passed
    if condition:
        passed += 1
        print("  pass ", name)
    else:
        failed.append(name)
        print("  FAIL ", name, str(info)[:300])

stamp = int(time.time())
print("Accounts and roles")
s, p = call("POST", "/auth/register", {"role": "patient", "name": "Test Patient", "email": f"p{stamp}@test.in",
    "password": "long-password", "birth_year": 1990, "accept_terms": True})
check("patient registers", s == 200, p)
pt = p["token"]
s, d = call("POST", "/auth/demo/doctor")
check("demo doctor signs in", s == 200, d)
dt, doctor_id = d["token"], d["user"]["id"]
s, other = call("POST", "/auth/register", {"role": "doctor", "name": "Dr. New", "email": f"d{stamp}@test.in",
    "password": "long-password", "registration_no": "X-1", "accept_terms": True})
ot = other["token"]
check("wrong password rejected", call("POST", "/auth/login", {"email": f"p{stamp}@test.in", "password": "nope-nope"})[0] == 401)
check("terms are required", call("POST", "/auth/register", {"role": "patient", "name": "No Terms",
    "email": f"n{stamp}@test.in", "password": "long-password", "accept_terms": False})[0] == 400)
check("patient blocked from doctor data", call("GET", "/patients", token=pt)[0] == 403)
check("doctor blocked from patient chat", call("POST", "/guide/chat", {"text": "fever"}, dt)[0] == 403)
check("signed-out request rejected", call("GET", "/appointments")[0] == 401)
own = call("GET", "/profiles", token=pt)[1]["profiles"][0]
s, me = call("PUT", f"/profiles/{own['id']}", {"name": "Test Patient", "allergies": "Penicillin"}, pt)
check("allergy saved", s == 200 and me["allergies"] == "Penicillin", me)

print("Booking and payment")
s, doctors = call("GET", "/doctors", token=pt)
check("only verified doctors listed", s == 200 and all(x["verified"] for x in doctors) and len(doctors) >= 8)
check("favourite toggles", call("POST", f"/doctors/{doctor_id}/favourite", token=pt)[1].get("favourite") is True)
slot = None
for offset in range(2, 14):
    s, free = call("GET", f"/doctors/{doctor_id}/slots?day={date.today() + timedelta(days=offset)}")
    if free.get("slots"):
        slot = free["slots"][0]
        break
check("free slot found", bool(slot))
booking = {"doctor_id": doctor_id, "starts_at": slot, "mode": "video", "symptoms": "Cough for three days", "consent": True}
check("consent required", call("POST", "/appointments", {**booking, "consent": False}, pt)[0] == 400)
s, appt = call("POST", "/appointments", booking, pt)
check("slot held", s == 200, appt)
aid = appt["id"]
s, rp = call("POST", "/auth/demo/patient")
check("same slot cannot be double booked", call("POST", "/appointments", booking, rp["token"])[0] == 409)
pay = {"appointment_id": aid, "purpose": "consultation", "method": "card", "account": "4000 0000 0000 0002",
       "idempotency_key": f"fail-{stamp}"}
s, r = call("POST", "/payments", pay, pt)
check("declined card recorded", s == 200 and r["status"] == "failed", r)
ok = {**pay, "account": "4111 1111 1111 1111", "idempotency_key": f"ok-{stamp}"}
s, r = call("POST", "/payments", ok, pt)
check("payment succeeds", r.get("status") == "success", r)
check("retry does not charge twice", call("POST", "/payments", ok, pt)[1]["id"] == r["id"])
check("report cannot be paid before it is final", call("POST", "/payments",
    {**ok, "purpose": "report", "idempotency_key": f"early-{stamp}"}, pt)[0] == 409)

print("Report workflow and safety")
check("another doctor cannot open it", call("GET", f"/reports/{aid}", token=ot)[0] == 404)
bad = {"diagnosis": "Respiratory infection", "medicines": [{"name": "Amoxicillin", "dose": "500 mg",
       "frequency": "Three times a day", "duration": "5 days"}]}
s, view = call("PUT", f"/reports/{aid}", bad, dt)
check("allergy conflict blocks", any("allergy" in x for x in view["safety"]["blockers"]), view)
check("blocked report cannot enter review", call("POST", f"/reports/{aid}/review", token=dt)[0] == 400)
over = {**bad, "medicines": [{"name": "Paracetamol", "dose": "1500 mg", "frequency": "Four times a day", "duration": "3 days"}]}
check("overdose blocks", bool(call("PUT", f"/reports/{aid}", over, dt)[1]["safety"]["blockers"]))
good = {**bad, "medicines": [{"name": "Paracetamol", "dose": "500 mg", "frequency": "Twice a day", "duration": "3 days"}]}
call("PUT", f"/reports/{aid}", good, dt)
check("draft hidden from patient", call("GET", f"/reports/{aid}", token=pt)[0] == 404)
final = {"patient_name": "Test Patient", "birth_year": 1990, "accept_responsibility": True, "warnings_reviewed": True}
check("draft cannot be finalised", call("POST", f"/reports/{aid}/finalize", final, dt)[0] == 409)
s, view = call("POST", f"/reports/{aid}/review", token=dt)
check("moves to review", view.get("status") == "in_review", view)
check("read-back required", call("POST", f"/reports/{aid}/finalize", final, dt)[0] == 409)
s, view = call("POST", f"/reports/{aid}/read-back", {"content_hash": view["content_hash"], "method": "speech"}, dt)
check("read-back recorded", view.get("read_back_done") is True, view)
s, view = call("PUT", f"/reports/{aid}", {**good, "advice": "Rest"}, dt)
check("editing cancels read-back", view["status"] == "draft" and not view["read_back_done"])
s, view = call("POST", f"/reports/{aid}/review", token=dt)
call("POST", f"/reports/{aid}/read-back", {"content_hash": view["content_hash"], "method": "speech"}, dt)
check("wrong identity rejected", call("POST", f"/reports/{aid}/finalize", {**final, "birth_year": 1980}, dt)[0] == 400)
s, view = call("POST", f"/reports/{aid}/finalize", final, dt)
check("report finalised", view.get("status") == "finalized", view)
check("final report is locked from edits", call("PUT", f"/reports/{aid}", good, dt)[0] == 409)
s, locked = call("GET", f"/reports/{aid}", token=pt)
check("unpaid report stays locked", locked.get("locked") is True and "content" not in locked, locked)
s, r = call("POST", "/payments", {**ok, "purpose": "report", "method": "upi", "account": "success@sandbox",
    "idempotency_key": f"report-{stamp}"}, pt)
check("report payment", r.get("status") == "success", r)
s, full = call("GET", f"/reports/{aid}", token=pt)
check("paid report opens", full.get("content", {}).get("diagnosis") == "Respiratory infection", full)
check("other patient cannot read it", call("GET", f"/reports/{aid}", token=rp["token"])[0] == 404)
check("rating saved", call("POST", f"/appointments/{aid}/rating", {"stars": 5}, pt)[0] == 200)

print("Video, recommendations, notifications")
check("doctor suggests video", call("POST", f"/appointments/{aid}/suggest-video", {"note": "Review"}, dt)[0] == 200)
check("signal sent", call("POST", f"/appointments/{aid}/signals", {"kind": "hello"}, pt)[0] == 200)
check("doctor receives signal", call("GET", f"/appointments/{aid}/signals", token=dt)[1][0]["kind"] == "hello")
check("outsider cannot join", call("GET", f"/appointments/{aid}/signals", token=ot)[0] == 404)
rec = {"patient_id": p["user"]["id"], "title": "Healthy diet", "url": "https://www.who.int/news-room/fact-sheets/detail/healthy-diet"}
check("doctor shares resource", call("POST", "/recommendations", rec, dt)[0] == 200)
check("unrelated doctor cannot", call("POST", "/recommendations", rec, ot)[0] == 403)
check("patient sees it", len(call("GET", "/recommendations", token=pt)[1]) == 1)
check("notifications arrive", len(call("GET", "/notifications", token=pt)[1]) >= 3)
check("unverified doctor cannot add videos", call("POST", "/videos", {"topic": "fever", "title": "Fever",
    "url": "https://www.youtube.com/watch?v=x", "source": "Test"}, ot)[0] == 403)
check("practice update", call("PUT", "/practice", {"specialty": "General Medicine", "qualifications": "MBBS",
    "experience_years": 1, "fee": 300, "report_fee": 50, "languages": ["en"],
    "availability": [{"weekday": 0, "start_min": 600, "end_min": 720}]}, ot)[0] == 200)

print("AI guidance, triage, translation, emergency")
s, a = call("POST", "/guide/chat", {"text": "How can I prevent dengue?"}, pt)
check("guidance answers", s == 200 and a["videos"] and a["safety_note"], a)
check("medicine request refused", call("POST", "/guide/chat", {"text": "Which medicine should I take for fever?"}, pt)[1]["source"] == "safety")
check("emergency flagged in Kannada", call("POST", "/guide/chat", {"text": "ನನಗೆ ಎದೆ ನೋವು"}, pt)[1]["urgent"] is True)
check("intent: emergency", call("POST", "/assistant/intent", {"text": "I need an ambulance"})[1]["intent"] == "emergency")
check("intent: booking", call("POST", "/assistant/intent", {"text": "book a doctor"})[1]["intent"] == "book")
s, t = call("POST", "/triage", {"text": "itchy rash on my arm since 3 days"})
check("symptoms routed", t["specialty"] == "Dermatology" and t["questions"] and t["doctors"], t)
s, tr = call("POST", "/translate", {"text": "Do you have a fever?", "source": "en", "target": "hi"}, dt)
check("phrasebook translation", tr.get("translation") == "क्या आपको बुखार है?", tr)
unknown = {"text": "The weather delayed my bus today", "source": "en", "target": "ta"}
s, tr = call("POST", "/translate", unknown, dt)
check("clear message without key", (s == 503 and "key" in tr["detail"].lower()) or s == 200, tr)
call("POST", "/corrections", {"kind": "translation", "source_text": unknown["text"], "original": "", "corrected": "சோதனை",
     "source": "en", "target": "ta"}, dt)
check("correction is reused", call("POST", "/translate", unknown, dt)[1].get("translation") == "சோதனை")
question = f"How much water should I drink {stamp}"
call("POST", "/corrections", {"kind": "answer", "source_text": question, "original": "x",
     "corrected": "Drink water regularly through the day."}, pt)
pending = call("GET", "/corrections/pending", token=dt)[1]
mine = next(c for c in pending if c["question"] == question)
check("doctor approves correction", call("POST", f"/corrections/{mine['id']}/review", {"approve": True}, dt)[0] == 200)
check("approved answer is used", call("POST", "/guide/chat", {"text": question}, pt)[1]["source"] == "doctor-reviewed")
check("transcript needs consent", call("POST", "/translate/sessions", {"doctor_lang": "en", "patient_lang": "hi",
      "turns": [{"a": 1}], "consent": False}, dt)[0] == 400)
check("transcript saved", call("POST", "/translate/sessions", {"doctor_lang": "en", "patient_lang": "hi",
      "turns": [{"a": 1}], "consent": True}, dt)[0] == 200)
check("module feedback", call("POST", "/feedback", {"module": "emergency", "stars": 4})[0] == 200)
check("emergency logged without account", call("POST", "/emergency/requests", {"lat": 12.97, "lng": 77.59})[0] == 200)
s, near = call("GET", "/emergency/nearby?lat=12.97&lng=77.59")
check("nearby search answers or explains", s == 200 or (s == 503 and "108" in near["detail"]), near)
s, new = call("POST", "/appointments", {**booking, "starts_at": free["slots"][-1]}, pt)
check("cancel works", s == 200 and call("POST", f"/appointments/{new['id']}/cancel", token=pt)[0] == 200, new)
check("lists load", all(call("GET", x, token=pt)[0] == 200 for x in ("/appointments", "/videos", "/translate/sessions", "/phrases", "/capabilities")))
check("doctor records load", call("GET", "/patients", token=dt)[0] == 200 and call("GET", "/practice", token=dt)[0] == 200)

print("Family profiles, symptom reports, cancellation rule, voice logs")
s, fam = call("GET", "/profiles", token=rp["token"])
mother = next((x for x in fam["profiles"] if x["relation"] == "Mother"), None)
check("demo account has family profiles with ailments", s == 200 and mother and len(mother["ailments"]) >= 2, fam)
s, reg = call("POST", "/auth/register", {"role": "patient", "name": "Detail Person", "email": f"x{stamp}@test.in",
    "password": "long-password", "birth_year": 1960, "accept_terms": True,
    "details": {"gender": "Female", "conditions": "Asthma, Kidney disease", "disabilities": "Hearing loss"}})
xt = reg["token"]
s, mine = call("GET", "/profiles", token=xt)
first = mine["profiles"][0]
check("sign-up details stored", first["gender"] == "Female" and len(first["ailments"]) == 2 and first["age"] > 60, first)
s, kid = call("POST", "/profiles", {"name": "Baby Person", "relation": "Daughter", "birth_year": 2020}, xt)
check("family profile added and made active", s == 200 and call("GET", "/profiles", token=xt)[1]["active"] == kid["id"], kid)
check("profile switch", call("POST", f"/profiles/{first['id']}/activate", token=xt)[0] == 200)
check("another account cannot use the profile", call("PUT", f"/profiles/{first['id']}", {"name": "Hack"}, pt)[0] == 404)
intake = {"lang": "kn", "words": ["ನನಗೆ ಮೂರು ದಿನದಿಂದ ಜ್ವರ ಇದೆ"], "symptoms": ["fever"], "denied": [], "amount": 3,
          "unit": "day", "severity": "mild"}
s, free = call("GET", f"/doctors/{doctor_id}/slots?day={date.today() + timedelta(days=4)}")
book2 = {**booking, "starts_at": free["slots"][-2], "intake": intake, "profile_id": first["id"]}
s, ap2 = call("POST", "/appointments", book2, xt)
check("booking carries the symptom report", s == 200, ap2)
call("POST", "/payments", {**ok, "appointment_id": ap2["id"], "idempotency_key": f"two-{stamp}"}, xt)
row = next(a for a in call("GET", "/appointments", token=dt)[1] if a["id"] == ap2["id"])
check("doctor receives report and patient details", row["intake"]["lang"] == "kn" and row["profile"]["disabilities"] == "Hearing loss" and row["profile"]["ailments"], row)
nsaid = {"diagnosis": "Joint pain", "medicines": [{"name": "Ibuprofen", "dose": "400 mg", "frequency": "Twice a day", "duration": "3 days"}]}
view = call("PUT", f"/reports/{ap2['id']}", nsaid, dt)[1]
check("ailments inform the safety check", any("recorded condition" in w for w in view["safety"]["warnings"]), view)
call("PUT", f"/profiles/{first['id']}", {"name": "Detail Person", "pregnant": True}, xt)
view = call("GET", f"/reports/{ap2['id']}", token=dt)[1]
check("pregnancy blocks anti-inflammatory", any("pregnancy" in w for w in view["safety"]["blockers"]), view)
log = {"profile_id": first["id"], "consent": True, "who": "patient", "text": "मुझे बुखार है", "lang_from": "hi",
       "lang_to": "en", "translation": "I have a fever.", "confirmed": True}
check("voice log needs consent", call("POST", "/logs", {**log, "consent": False}, dt)[0] == 400)
check("doctor saves voice exchange", call("POST", "/logs", log, dt)[0] == 200)
logs = call("GET", f"/logs?profile={first['id']}", token=xt)[1]
check("exchange appears in patient log", logs and logs[0]["from"] == "hi" and logs[0]["translation"] == "I have a fever.", logs)
check("other doctor cannot read logs", call("GET", f"/logs?profile={first['id']}", token=ot)[0] == 403)
s, free = call("GET", f"/doctors/{doctor_id}/slots?day={date.today() + timedelta(days=5)}")
s, ap3 = call("POST", "/appointments", {**book2, "starts_at": free["slots"][-1]}, xt)
check("doctor cannot cancel without a reason", call("POST", f"/appointments/{ap3['id']}/cancel", token=dt)[0] == 400)
check("short reason rejected", call("POST", f"/appointments/{ap3['id']}/cancel", {"category": "Clinic closed", "detail": "no"}, dt)[0] == 400)
check("valid reason accepted", call("POST", f"/appointments/{ap3['id']}/cancel", {"category": "Clinic closed", "detail": "Power repair all day"}, dt)[0] == 200)
row = next(a for a in call("GET", "/appointments", token=xt)[1] if a["id"] == ap3["id"])
check("patient sees the reason", "Power repair" in row["cancel_reason"], row)
call("PUT", f"/reports/{ap2['id']}", good, dt)
call("POST", f"/reports/{ap2['id']}/review", token=dt)
view = call("GET", f"/reports/{ap2['id']}", token=dt)[1]
call("POST", f"/reports/{ap2['id']}/read-back", {"content_hash": view["content_hash"], "method": "speech"}, dt)
s, done = call("POST", f"/reports/{ap2['id']}/finalize", {**final, "patient_name": "Detail Person", "birth_year": 1960, "ongoing": True}, dt)
after = call("GET", "/profiles", token=xt)[1]["profiles"][0]
check("final report updates patient history", s == 200 and after["recent"]["diagnosis"] == "Respiratory infection" and len(after["ailments"]) == 3 and "Paracetamol" in after["current_medicines"], after)
people = call("GET", "/patients", token=dt)[1]
check("doctor records list each person", any(x["id"] == first["id"] and x["recent"] for x in people), people)
check("doctor marks recovery", len(call("POST", f"/profiles/{first['id']}/condition", {"index": 2, "status": "recovered"}, dt)[1]["ailments"]) == 2)
s, v = call("POST", "/auth/voice-register", {"name": "Voice Person", "language": "te", "birth_year": 1955, "allergies": "Sulfa", "consent": True})
check("voice registration", s == 200 and v["device_key"], v)
check("voice account reopens with device key", call("POST", "/auth/resume", {"key": v["device_key"]})[1]["user"]["name"] == "Voice Person")
check("wrong device key rejected", call("POST", "/auth/resume", {"key": "x" * 40})[0] == 401)
s, a = call("POST", "/guide/chat", {"text": "Tell me about typhoid"}, pt)
check("offline condition library answers", "Typhoid" in a["answer"], a)
s, tr = call("POST", "/translate", {"text": "How old are you?", "source": "en", "target": "kn"}, dt)
check("new interpreter sentences", tr.get("source") == "phrasebook", tr)

print(f"\n{passed} passed, {len(failed)} failed")
sys.exit(1 if failed else 0)
