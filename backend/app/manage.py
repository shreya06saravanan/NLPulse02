"""Admin command: verify a doctor after checking their registration.  python -m app.manage verify email@example.com"""
import sys

from .db import tx

if __name__ == "__main__":
    if len(sys.argv) != 3 or sys.argv[1] != "verify":
        sys.exit("Usage: python -m app.manage verify <doctor-email>")
    with tx() as db:
        row = db.execute("UPDATE doctors SET verified=TRUE FROM users WHERE users.id=doctors.user_id AND users.email=%s "
                         "RETURNING users.name", (sys.argv[2].lower(),)).fetchone()
    print(f"Verified {row['name']}" if row else "No doctor with that email.")
