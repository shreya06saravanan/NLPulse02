"""Rule-based clinical guard rails. These run without any AI key and AI output can never override them."""
import re

# Phrases that should always send a person to emergency help, in the supported languages.
RED_FLAGS = [
    "chest pain", "heart attack", "can't breathe", "cannot breathe", "difficulty breathing", "breathless",
    "unconscious", "not breathing", "stroke", "seizure", "severe bleeding", "heavy bleeding", "suicid",
    "kill myself", "poison", "snake bite", "accident", "fainted", "ambulance", "emergency",
    "सीने में दर्द", "सांस नहीं", "साँस नहीं", "बेहोश", "एम्बुलेंस", "आपातकाल", "दुर्घटना", "खून बह",
    "ಎದೆ ನೋವು", "ಉಸಿರಾಟ", "ಪ್ರಜ್ಞೆ", "ಆಂಬ್ಯುಲೆನ್ಸ್", "ತುರ್ತು", "ಅಪಘಾತ", "ರಕ್ತಸ್ರಾವ",
    "ఛాతీ నొప్పి", "ఊపిరి", "స్పృహ", "అంబులెన్స్", "అత్యవసర", "ప్రమాదం", "రక్తస్రావం",
    "நெஞ்சு வலி", "மூச்சு", "மயக்கம்", "ஆம்புலன்ஸ்", "அவசரம்", "விபத்து", "ரத்தப்போக்கு",
]

MEDICINE_REQUEST = re.compile(
    r"(which|what|suggest|give|recommend|prescribe).{0,30}(medicine|tablet|drug|antibiotic|syrup|injection)"
    r"|how (much|many).{0,30}(mg|tablet|dose|paracetamol|ibuprofen|medicine)"
    r"|\bdos(e|age)\b|do i have|diagnose|कौन सी दवा|दवाई बता|ಯಾವ ಔಷಧ|ఏ మందు|என்ன மருந்து", re.I)
DOSE_IN_ANSWER = re.compile(r"\b\d+(\.\d+)?\s?(mg|mcg|ml|g|tablets?|capsules?)\b|\byou (have|are suffering from)\b", re.I)

def is_emergency(text: str) -> bool:
    low = text.lower()
    return any(flag in low for flag in RED_FLAGS)

# Small reference table for prototype checks. A production system must use a licensed drug database.
DRUGS = {
    "paracetamol": {"max": 4000}, "acetaminophen": {"max": 4000}, "dolo": {"max": 4000, "same": "paracetamol"},
    "crocin": {"max": 4000, "same": "paracetamol"}, "ibuprofen": {"max": 3200, "class": "nsaid"},
    "diclofenac": {"max": 150, "class": "nsaid"}, "aspirin": {"max": 4000, "class": "nsaid"},
    "naproxen": {"max": 1500, "class": "nsaid"}, "amoxicillin": {"max": 3000, "class": "penicillin"},
    "ampicillin": {"max": 4000, "class": "penicillin"}, "augmentin": {"max": 3000, "class": "penicillin"},
    "azithromycin": {"max": 500, "class": "macrolide"}, "cefixime": {"max": 400, "class": "cephalosporin"},
    "cotrimoxazole": {"max": 1920, "class": "sulfa"}, "metformin": {"max": 2550},
    "amlodipine": {"max": 10}, "atorvastatin": {"max": 80}, "pantoprazole": {"max": 80},
    "omeprazole": {"max": 40}, "cetirizine": {"max": 10}, "montelukast": {"max": 10},
    "warfarin": {"max": 10}, "ors": {},
}
INTERACTIONS = {
    ("aspirin", "warfarin"): "raises bleeding risk", ("ibuprofen", "warfarin"): "raises bleeding risk",
    ("diclofenac", "warfarin"): "raises bleeding risk", ("aspirin", "ibuprofen"): "can reduce aspirin's heart protection",
    ("diclofenac", "ibuprofen"): "doubles up on anti-inflammatory medicines",
}
# Doses per day for the frequency choices offered in the report form.
FREQUENCIES = {"Once a day": 1, "Twice a day": 2, "Three times a day": 3, "Four times a day": 4,
               "At bedtime": 1, "Only when needed": 1}

def check_prescription(medicines: list[dict], allergies: str, age: int | None, person: dict | None = None) -> dict:
    """Return blockers (must be fixed) and warnings (doctor must acknowledge)."""
    blockers, warnings, seen = [], [], {}
    allergy_text = allergies.lower()
    for index, med in enumerate(medicines, 1):
        name = med.get("name", "").strip()
        label = name or f"Medicine {index}"
        missing = [f for f in ("name", "dose", "frequency", "duration") if not str(med.get(f, "")).strip()]
        if missing:
            blockers.append(f"{label}: add {', '.join(missing)}.")
        if not name:
            continue
        key = next((d for d in DRUGS if re.search(rf"\b{d}\b", name.lower())), None)
        if not key:
            warnings.append(f"{label} is not in the safety reference. Check dose, allergy and interactions yourself.")
            if allergy_text and name.lower().split()[0] in allergy_text:
                blockers.append(f"{label}: the patient reports an allergy to this medicine.")
            continue
        info = DRUGS[key]
        generic, group = info.get("same", key), info.get("class")
        if key in allergy_text or generic in allergy_text or (group and group in allergy_text):
            blockers.append(f"{label}: conflicts with the recorded allergy ({allergies}).")
        if generic in seen:
            blockers.append(f"{label} repeats {seen[generic]} (both contain {generic}).")
        seen[generic] = label
        strength = re.search(r"(\d+(?:\.\d+)?)\s*mg\b", med.get("dose", ""), re.I)
        times = FREQUENCIES.get(med.get("frequency", ""), 1)
        if strength and info.get("max") and float(strength.group(1)) * times > info["max"]:
            blockers.append(f"{label}: {float(strength.group(1)) * times:g} mg a day is above the usual adult maximum of {info['max']} mg.")
        elif info.get("max") and not strength:
            warnings.append(f"{label}: write the dose in mg so the daily maximum can be checked.")
        if generic == "aspirin" and age is not None and age < 16:
            blockers.append("Aspirin should not be given to a child under 16.")
        if age is not None and age < 12:
            warnings.append(f"{label}: patient is {age}. Confirm the dose is adjusted for weight.")
    person = person or {}
    taking = person.get("current_medicines", "").lower()
    problems = " ".join([c["name"] for c in person.get("ailments", [])] + [person.get("disabilities", "")]).lower()
    for (a, b), reason in INTERACTIONS.items():
        if (a in seen and (b in seen or b in taking)) or (b in seen and a in taking):
            warnings.append(f"{a.title()} with {b} {reason}.")
    for generic, label in seen.items():
        nsaid = DRUGS.get(generic, {}).get("class") == "nsaid"
        if generic in taking:
            warnings.append(f"{label}: the patient is already taking {generic}. Check the total daily dose.")
        if nsaid and person.get("pregnant"):
            blockers.append(f"{label}: anti-inflammatory medicines need to be avoided in this pregnancy record.")
        if nsaid and re.search(r"kidney|ulcer|asthma|heart failure|hypertension|blood pressure", problems):
            warnings.append(f"{label}: use caution with the patient's recorded condition.")
        if generic == "paracetamol" and re.search(r"liver|hepatitis|jaundice|cirrhosis", problems):
            warnings.append(f"{label}: liver condition recorded. Review the dose.")
        if generic == "metformin" and "kidney" in problems:
            warnings.append(f"{label}: kidney condition recorded. Check kidney function.")
    if person.get("pregnant") and seen:
        warnings.append("The patient is recorded as pregnant. Confirm every medicine is suitable.")
    if not allergy_text:
        warnings.append("No allergy history is recorded. Ask the patient before finalising.")
    return {"blockers": blockers, "warnings": warnings}
