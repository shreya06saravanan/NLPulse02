# API

All bodies are JSON. Send `Authorization: Bearer <token>` (from register, login or demo login).
Errors are `{"detail": "message"}`. Interactive schemas with every field are at `/api/docs`, and the OpenAPI file at `/api/openapi.json`.
Signed-in routes also check that the record belongs to the caller.

`GET /api/health` is public.

## Accounts

| Method | Path | Who |
|---|---|---|
| POST | `/api/auth/register` | Public |
| POST | `/api/auth/login` | Public |
| POST | `/api/auth/demo/{role}` | Public |
| GET | `/api/me` | Signed in |
| PUT | `/api/me` | Signed in |

## Doctors

| Method | Path | Who |
|---|---|---|
| GET | `/api/doctors` | Public |
| GET | `/api/doctors/{doctor_id}` | Public |
| GET | `/api/doctors/{doctor_id}/slots` | Public |
| POST | `/api/doctors/{doctor_id}/favourite` | Patient |
| GET | `/api/practice` | Doctor |
| PUT | `/api/practice` | Doctor |

## Appointments and payments

| Method | Path | Who |
|---|---|---|
| POST | `/api/appointments` | Patient |
| POST | `/api/payments` | Patient |
| GET | `/api/appointments` | Signed in |
| POST | `/api/appointments/{appointment_id}/cancel` | Signed in |
| POST | `/api/appointments/{appointment_id}/suggest-video` | Doctor |
| POST | `/api/appointments/{appointment_id}/rating` | Patient |
| POST | `/api/appointments/{appointment_id}/signals` | Signed in |
| GET | `/api/appointments/{appointment_id}/signals` | Signed in |
| GET | `/api/patients` | Doctor |

## Medical reports

| Method | Path | Who |
|---|---|---|
| GET | `/api/reports/{appointment_id}` | Signed in |
| PUT | `/api/reports/{appointment_id}` | Doctor |
| POST | `/api/reports/{appointment_id}/review` | Doctor |
| POST | `/api/reports/{appointment_id}/read-back` | Doctor |
| POST | `/api/reports/{appointment_id}/finalize` | Doctor |

## AI assistance

| Method | Path | Who |
|---|---|---|
| GET | `/api/capabilities` | Public |
| POST | `/api/assistant/intent` | Public |
| POST | `/api/guide/chat` | Patient |
| DELETE | `/api/guide/history` | Patient |
| POST | `/api/triage` | Public |
| GET | `/api/phrases` | Public |
| POST | `/api/translate` | Signed in |
| POST | `/api/translate/sessions` | Signed in |
| GET | `/api/translate/sessions` | Signed in |
| POST | `/api/corrections` | Signed in |
| GET | `/api/corrections/pending` | Doctor |
| POST | `/api/corrections/{correction_id}/review` | Doctor |

## Emergency, feedback and education

| Method | Path | Who |
|---|---|---|
| GET | `/api/emergency/nearby` | Public |
| POST | `/api/emergency/requests` | Public |
| POST | `/api/feedback` | Public |
| GET | `/api/notifications` | Signed in |
| POST | `/api/notifications/read` | Signed in |
| GET | `/api/videos` | Public |
| POST | `/api/videos` | Doctor |
| GET | `/api/recommendations` | Signed in |
| POST | `/api/recommendations` | Doctor |

## Examples

```bash
TOKEN=$(curl -s -X POST localhost:3000/api/auth/demo/patient | python3 -c "import sys,json;print(json.load(sys.stdin)['token'])")
curl -s localhost:3000/api/appointments -H "authorization: Bearer $TOKEN"
curl -s -X POST localhost:3000/api/assistant/intent -H 'content-type: application/json' -d '{"text":"I need an ambulance"}'
```

## Sandbox payment values

| Method | Succeeds | Fails |
|---|---|---|
| card | 4111 1111 1111 1111 | 4000 0000 0000 0002 |
| upi | success@sandbox | fail@sandbox |

## Patient details and voice

| Method | Path | Who |
|---|---|---|
| POST | `/api/auth/voice-register` | Public |
| POST | `/api/auth/resume` | Holder of the device key |
| GET, POST | `/api/profiles` | Patient |
| PUT | `/api/profiles/{profile_id}` | Patient (own) |
| POST | `/api/profiles/{profile_id}/activate` | Patient (own) |
| POST | `/api/profiles/{profile_id}/condition` | Treating doctor |
| GET, POST | `/api/logs` | Patient (own) or treating doctor |
