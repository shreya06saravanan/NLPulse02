"""Static regression checks for the browser voice engine; standard library only."""
import json
from pathlib import Path

ROOT = Path(__file__).resolve().parents[1]
speech = (ROOT / "web/src/speech.ts").read_text(encoding="utf-8")
voice = (ROOT / "web/src/voice.ts").read_text(encoding="utf-8")
health = (ROOT / "web/src/health.ts").read_text(encoding="utf-8")
phrases = json.loads((ROOT / "backend/app/phrases_extra.json").read_text(encoding="utf-8"))

assert len(phrases) >= 120, f"Expected at least 120 consultation phrases, got {len(phrases)}"
for index, phrase in enumerate(phrases):
    assert phrase.get("speaker") in {"doctor", "patient"}, f"Invalid speaker at phrase {index}"
    assert all(code in phrase.get("text", {}) for code in ("en", "hi", "kn", "te", "ta")), f"Missing translation at phrase {index}"

for token in ("detectLanguage", "startStopMonitor", "voice-stop", "manualMic.stop", "STOP_WORDS"):
    assert token in speech, f"Missing speech engine capability: {token}"
for token in ("STOP_COMMAND", "voice-stop", "detectLanguage", "manualMic.stop"):
    assert token in voice, f"Missing voice orchestration capability: {token}"
for token in ("bukhaar", "mujhe", "nange", "noppi", "irumal"):
    assert token in speech + health, f"Missing Romanised speech alias: {token}"

print(f"Voice engine checks passed: {len(phrases)} multilingual phrases.")
