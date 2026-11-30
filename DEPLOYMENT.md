# Deployment

## On your own computer
`docker compose up --build`, then open http://localhost:3000.

## HTTPS on Render (for phones and a live link)
1. Push this repository to GitHub.
2. In Render choose **New → Blueprint** and select the repository. `render.yaml` creates the app and database.
3. When asked, set `ENCRYPTION_KEY` to the output of
   `python3 -c "import base64,os;print(base64.urlsafe_b64encode(os.urandom(32)).decode())"`.
   `ANTHROPIC_API_KEY` may be left empty.
4. Open the `https://...onrender.com` address on your phone.

Free tiers sleep when idle and have usage limits; open the link a few minutes before a demo. Check the provider's current terms.

## Any server with Docker
Run the compose file behind a reverse proxy that provides HTTPS (for example Caddy), set a strong
`POSTGRES_PASSWORD`, `JWT_SECRET` and `ENCRYPTION_KEY`, set `DEMO_MODE=false` on a fresh database,
and set `FORWARDED_ALLOW_IPS` to the proxy's address.

## Verifying a real doctor
After checking their registration: `docker compose exec app python -m app.manage verify doctor@example.com`

## Android package (optional)
Once deployed with HTTPS, a tool such as PWABuilder can wrap the installable web app as an Android package.

## Before real patients
Licensed drug database, a real payment gateway with server-side verification, a TURN server for video on
restrictive networks, one-time-password sign-in, database migrations and backups, shared rate limiting,
clinical, privacy and legal review (including India's data protection and telemedicine rules),
and native-speaker review of all translated text.
