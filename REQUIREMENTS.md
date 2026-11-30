# Requirement coverage

**Done** works in this prototype. **Partial** works with the stated limit.

| # | Requirement | Status | Notes |
|---|---|---|---|
| 1 | Patient and doctor dashboards, role sign-in | Done | |
| 2 | Mobile-first responsive UI, voice assistant | Done | |
| 3 | Indian languages | Partial | Voice and translation selectable in 9; main patient labels in en, hi, kn, te, ta; other screen text in English |
| 4 | Speech, NLP, translation, language and intent detection | Partial | Browser speech; keyword intent; script-based language detection; free-form translation needs an AI key |
| 5 | Emergency assistance | Done | Phone numbers come from OpenStreetMap when listed; 108/112 always shown |
| 6–8 | Discovery, slots, booking, payment, favourites, history, profiles | Done | Payment is a built-in sandbox, not a real gateway |
| 9–10 | Pay to unlock final report; secure access; download | Done | Print to PDF or HTML download |
| 11–12 | Health guidance, videos, warnings | Partial | Open questions need an AI key; most video entries are trusted-channel searches |
| 13–15 | Live translation | Partial | Turn by turn, not simultaneous; noise handling relies on the browser; unclear speech is flagged |
| 16 | Feedback in four modules | Done | |
| 17–18 | Doctor profile, appointments, records, history | Done | |
| 19–22 | Dictated or typed report, sections, read-back, approval | Done | Dictation is in English; device without a voice falls back to on-screen reading, recorded as manual |
| 23 | Safety checks, identity, consent, terms | Partial | Small reference list of medicines, adult limits only |
| 24 | Video consultation | Partial | Peer to peer; some networks need a TURN server |
| 25–26 | Verified profiles and comparison | Done | Verification is an admin command; sample doctors are fictional |
| 27–28 | Doctor video recommendations | Done | |
| 29 | Stack | Done | React (not Next.js), TypeScript, Tailwind, FastAPI, PostgreSQL |
| 30 | LLM and speech services | Partial | Optional LLM; browser speech services |
| 31 | Sandbox payment, maps, location, video | Done | |
| 32–33 | Auth, roles, encryption, keys, consent, permissions | Done | See Architecture for what is encrypted |
| 34 | Notifications and statuses | Partial | In-app only; no SMS or push |
| 35–36 | Working workflows and failure handling | Done | |
| 37 | Database relationships | Done | |
| 38 | End-to-end tests; AI never prescribes | Done | Rules and output filter; filters cannot guarantee every model reply, so human review remains necessary |
| 39–40 | Source, documents, phased delivery | Done | |
| 41 | Correction from feedback | Done | Reuses reviewed corrections; no model training |
| 42–44 | Symptom-based recommendation, clarification, confirmation | Done | Rule-based |
| 45 | Trusted video dataset, extendable by doctors | Done | |

## Next phases
1. Real gateway, SMS reminders, TURN server.
2. Speech and translation service built for Indian languages, with measured accuracy.
3. Licensed drug database and clinician-reviewed content.

## Added features

| Feature | Status | Notes |
|---|---|---|
| Spoken "voice or buttons" question and hands-free control | Done | One tap first, because browsers require it |
| Symptom report by voice or typing, read back, confirmed, two languages for patient and doctor | Done | en, hi, kn, te, ta; built from recognised symptoms plus the exact words |
| Larger offline condition library | Partial | 107 conditions, not all diseases; not clinically reviewed |
| Patient details, family profiles, "Who am I helping today?", automatic history | Done | |
| Indian voice preference and voice picker | Partial | Depends on voices installed on the device |
| Helper character, animations, larger text | Done | |
| Doctor sees ailments and recent history; reasoned cancellation within 12 hours | Done | Measured from booking time |
| Spoken interpreter with patient confirmation and patient logs | Partial | Offline free speech is limited |
