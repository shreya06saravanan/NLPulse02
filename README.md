# NLPulse

Voice-first healthcare in Indian languages: emergency help, doctor booking, doctor-approved medical reports,
health guidance and face-to-face translation. One installable web app for phones and laptops.

![Patient home on a phone](docs/screenshots/home.png)

## Start it

You need Docker with Compose.

```bash
docker compose up --build
```

Open **http://localhost:3000** and tap **Demo patient** or **Demo doctor**.
No `.env` file or secret key is needed. `docker compose down -v` erases all data.

## Beginner steps: run it in your browser with GitHub Codespaces

You do not need to install anything on your computer.

1. Open your repository on github.com, press the green **Code** button, **Codespaces**, then **Create codespace on main**
   (or reopen the one you already have). Wait until the editor appears.
2. Drag `NLPulse-voice.zip` from your computer onto the file list on the left.
3. Click in the **Terminal** at the bottom, paste this and press Enter. It replaces the old files with the new ones.

   ```bash
   unzip -o NLPulse-voice.zip -d /tmp/new && cp -a /tmp/new/NLPulse/. . && rm -f NLPulse-voice.zip web/src/pages/Voice.tsx
   ```

4. Start the app (the first time takes a few minutes):

   ```bash
   docker compose down -v
   docker compose up --build
   ```

   It is ready when the log shows `Uvicorn running on http://0.0.0.0:3000`. Leave this terminal running.
5. Open the **Ports** tab next to the terminal, find port **3000** and click the globe icon. Use **Chrome** or **Edge**
   and allow the microphone when asked.
6. Save your work to GitHub: open a second terminal (the **+** button) and run

   ```bash
   git add -A && git commit -m "Add voice-first features" && git push
   ```

If step 4 stops with an error, run `docker compose build --no-cache --progress=plain 2>&1 | tail -n 60`
and read (or share) the lines above the last `ERROR`.

To stop the app press `Ctrl+C`. `docker compose down -v` erases all data.

## Try it in five minutes

1. On the first screen tap anywhere. The app asks aloud "voice or buttons?". Say **voice** (or press a button).
2. Say **demo patient**. It asks **"Who am I helping today?"** Say **me** or **mother**.
3. Say **new report**, describe the problem, answer how long and how bad, say **no**, listen, then say **yes**.
4. Tap or say **Book Dr. Ananya Rao**, say the number of a time, then **yes** to share and **yes** to the test payment.
5. Sign out, then **Demo doctor**: see ailments, medicines, the most recent visit and the report in two languages.
   Cancel a booking (a reason is required). **Translate**: tick consent, *Start hands-free conversation*.
6. Write a report with **Amoxicillin** for Ravi Kumar (penicillin allergy, so it is blocked), change to Paracetamol,
   review, listen, verify name and birth year 1988, tick *continuing condition* if it applies, and finalise.
   The patient's **Patient details** page updates by itself.

## Voice commands

`home`, `doctors`, `visits`, `guide`, `translate`, `new report`, `my details`, `emergency`, `change person`,
`numbers` (then say a number), the words on any button, `back`, `scroll down`, `read page`, `help`, `stop voice`.
Inside a conversation, `stop` ends it.

## What works without any key

| Feature | Without a key | With an AI key |
|---|---|---|
| Voice input and read-aloud | Browser speech engine (needs Chrome or Edge, and internet for recognition) | Same |
| Symptom report in two languages | Recognises 32 common symptoms, duration and severity in English, Hindi, Kannada, Telugu, Tamil; keeps the patient's exact words | Same |
| Condition library | 107 common conditions with general care and warning signs (English) | Open questions too |
| Translation | 45 consultation sentences in 5 languages, saved corrections, the browser's own translator where it exists, otherwise recognised key points | Free-form text |
| Prescription checks, booking, payments (sandbox) | Yes | Same |

## Configuration

Copy `.env.example` to `.env` to change anything, then restart.

## Use it on a phone

Browsers allow the microphone, camera, location and app installation only on `localhost` or **HTTPS**.
Opening `http://<laptop-ip>:3000` on a phone shows the app, but those features stay off.
Deploy it with HTTPS (see [Deployment](docs/DEPLOYMENT.md)), then choose **Install app** (Android Chrome)
or **Add to Home Screen** (iPhone Safari).

Voice input works best in Chrome or Edge and needs internet. Firefox has no voice input; typing always works.
Spoken playback depends on the voices installed on the device.

## Tests

```bash
python3 tests/e2e.py http://localhost:3000     # 90 end-to-end checks, standard library only
```

The same checks run on every push through GitHub Actions.

## Documentation

- [Architecture](docs/ARCHITECTURE.md)
- [API](docs/API.md) (interactive version at `/api/docs`)
- [Database](docs/DATABASE.md)
- [Deployment](docs/DEPLOYMENT.md)
- [Voice engine](docs/VOICE_ENGINE.md)
- [Requirement coverage and known limits](docs/REQUIREMENTS.md)

## Stack

React 19 + TypeScript + Tailwind CSS (bundled with esbuild), Python FastAPI, PostgreSQL 16, WebRTC.

## Important

This is a prototype, not a medical device. Sample doctors, hospital and patients are fictional.
The AI does not diagnose or prescribe. In an emergency in India call **108** or **112**.

## Limits to know about

- A browser will not play sound until the page is touched once, so the voice question follows one tap or key press.
  The browser's own microphone permission also needs one tap.
- The speaking voice comes from the device. NLPulse prioritises Indian-locale voices and known Indian voice names, then natural/neural-labelled voices when installed. It cannot install voices or guarantee a neural/human voice; availability depends on the operating system and browser.
- The condition library is not every disease, names no medicines or doses, and has not been reviewed by clinicians.
- Offline translation of free speech may give key points only, or nothing. Use a human interpreter for serious decisions.
- A doctor may cancel only within 12 hours **after the booking was made** (change `CANCEL_HOURS` in `backend/app/config.py`).
- Many screen labels are in English even when another language is chosen.
