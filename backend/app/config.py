"""Settings read from the environment. Every value has a safe default so the app starts without a .env file."""
import os
from datetime import timedelta, timezone

def env(name: str, default: str = "") -> str:
    return os.getenv(name, "").strip() or default

DATABASE_URL = env("DATABASE_URL", "postgresql://nlpulse:nlpulse@db:5432/nlpulse")
DATA_DIR = env("DATA_DIR", "/data")
STATIC_DIR = env("STATIC_DIR", "static")
DEMO_MODE = env("DEMO_MODE", "true").lower() == "true"
ANTHROPIC_API_KEY = env("ANTHROPIC_API_KEY")
ANTHROPIC_MODEL = env("ANTHROPIC_MODEL", "claude-haiku-5-5")
OPENAI_API_KEY = env("OPENAI_API_KEY")
OPENAI_BASE_URL = env("OPENAI_BASE_URL", "https://api.openai.com/v1")
OPENAI_MODEL = env("OPENAI_MODEL", "gpt-4o-mini")
OVERPASS_URL = env("OVERPASS_URL", "https://overpass-api.de/api/interpreter")
TERMS_VERSION = "2026-11"
IST = timezone(timedelta(hours=5, minutes=30))
HOLD_MINUTES = 10
LANGUAGES = {
    "en": "English", "kn": "Kannada", "hi": "Hindi", "te": "Telugu", "ta": "Tamil",
    "ml": "Malayalam", "mr": "Marathi", "bn": "Bengali", "gu": "Gujarati",
}
CANCEL_HOURS = 12  # a doctor may cancel only this long after the booking is made
