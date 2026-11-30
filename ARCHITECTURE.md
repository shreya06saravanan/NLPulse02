# Architecture

```mermaid
flowchart LR
  subgraph Device["Phone or laptop browser (installable app)"]
    UI[React + TypeScript]
    SP[Speech recognition and playback]
    SW[Offline app shell]
    RTC[WebRTC video]
  end
  UI -->|HTTPS JSON, signed token| API[FastAPI]
  API --> DB[(PostgreSQL)]
  API -.optional.-> LLM[Anthropic or OpenAI-compatible model]
  API -.-> OSM[OpenStreetMap Overpass]
  RTC <-->|encrypted peer to peer| RTC2[Other participant]
  RTC -->|set-up messages| API
```

## Layout

```
backend/app/
  main.py        app, security headers, serves the web build
  config.py      environment settings with safe defaults
  db.py          one transaction per unit of work
  schema.sql     tables and constraints
  security.py    passwords, tokens, encryption, roles, rate limits
  safety.py      emergency phrases, medicine-request refusal, prescription checks
  llm.py         optional AI provider
  knowledge.py   offline topics, symptom routing, phrasebook, videos
  routers/       auth, doctors, appointments, reports, assist, care
web/src/
  main.tsx       shell, navigation, routes
  speech.ts      voice input and output
  ui.tsx         shared components and sandbox checkout
  pages/         one file per screen area
tests/e2e.py
```

## Main flows

**Booking.** Choose slot → server holds it for 10 minutes → sandbox payment → confirmed.
A unique index prevents double booking. A repeated payment request with the same key returns the first result.

**Report.** `draft → in_review → finalized`. Editing returns it to draft and cancels the read-back.
Finalising requires: no safety blockers, read-back of exactly this content, patient name and birth year match,
warnings acknowledged and the doctor's declaration. The patient sees it only when finalised **and** paid.

**AI answer order.** Emergency rule → medicine or diagnosis refusal → doctor-approved correction →
language model (output filtered for doses and diagnoses) → offline library.

**Learning from feedback.** A patient's translation fix is reused for that patient only. A suggested health-answer
fix reaches others only after a verified doctor approves it. No model is retrained.

## Security

- scrypt password hashes; signed 12-hour tokens; role checked on every protected route; ownership checked on every record.
- Health profiles, symptom reports, cancellation reasons, voice logs, report content, prescriptions, chats, transcripts and corrections are encrypted with Fernet.
  Names, emails, appointment times and payment amounts are not encrypted.
- Keys come from the environment or are generated on first start on a private volume. Losing the key makes encrypted data unreadable.
- Parameterised SQL, input length limits, per-address rate limits, no card or UPI value stored.

## Failure handling

| Situation | Behaviour |
|---|---|
| No internet | App shell and emergency numbers load; banner shown |
| Slow or dropped request | 30 s timeout, one retry for reads, safe payment retry |
| Unclear speech | Low confidence is flagged; words can be corrected before use |
| Translation unavailable | Clear message, retry, ready sentences |
| Payment declined | Recorded, no charge, patient notified |
| Doctor unavailable | Booking refused with other options |
| Map or AI service down | 108, map link, or offline library |
