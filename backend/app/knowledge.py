"""Offline health content: topics, symptom routing, trusted links and the medical phrasebook."""
import json
import re
from pathlib import Path

from urllib.parse import quote_plus

def apollo_search(topic: str) -> dict:
    return {"title": f"Apollo Hospitals videos about {topic}", "source": "YouTube search",
            "url": "https://www.youtube.com/results?search_query=" + quote_plus(f"Apollo Hospitals {topic}")}

WHO = "https://www.who.int/news-room/fact-sheets/detail/"
TOPICS = {
    "fever": {"words": ["fever", "temperature", "बुखार", "ಜ್ವರ", "జ్వరం", "காய்ச்சல்"],
        "answer": "Rest, drink fluids often and wear light clothing. Check your temperature every few hours. See a doctor if fever lasts more than 2 days, goes above 39.4 °C (103 °F), or comes with a rash, stiff neck, bleeding, confusion or trouble breathing. Babies under 3 months with fever need care immediately.",
        "link": ("WHO: Dengue and severe dengue", WHO + "dengue-and-severe-dengue")},
    "dengue": {"words": ["dengue", "mosquito", "डेंगू", "ಡೆಂಗ್ಯೂ", "డెంగ్యూ", "டெங்கு"],
        "answer": "Prevent mosquito bites: empty standing water weekly, use nets and repellent, and cover arms and legs. Belly pain, repeated vomiting, bleeding gums, tiredness or restlessness during dengue are warning signs that need hospital care. Do not take pain medicines without asking a doctor.",
        "link": ("WHO: Dengue and severe dengue", WHO + "dengue-and-severe-dengue")},
    "diabetes": {"words": ["diabetes", "sugar", "मधुमेह", "शुगर", "ಮಧುಮೇಹ", "ಸಕ್ಕರೆ", "మధుమేహం", "షుగర్", "நீரிழிவு", "சர்க்கரை"],
        "answer": "Lower your risk with 150 minutes of activity a week, more vegetables, pulses and whole grains, fewer sugary drinks, and a healthy weight. Get blood sugar tested if you are often thirsty, pass urine frequently, feel unusually tired or have slow-healing wounds.",
        "link": ("WHO: Diabetes", WHO + "diabetes")},
    "blood pressure": {"words": ["blood pressure", "hypertension", " bp", "रक्तचाप", "ರಕ್ತದೊತ್ತಡ", "రక్తపోటు", "ரத்த அழுத்தம்"],
        "answer": "Reduce salt, stay active, limit alcohol, avoid tobacco and sleep well. High blood pressure often has no symptoms, so check it regularly. A very high reading with chest pain, severe headache, weakness or vision changes is an emergency.",
        "link": ("WHO: Hypertension", WHO + "hypertension")},
    "heart health": {"words": ["heart", "cholesterol", "हृदय", "ಹೃದಯ", "గుండె", "இதயம்"],
        "answer": "Do not smoke, move daily, eat fruit and vegetables, cut back on salt and fried food, and check blood pressure, sugar and cholesterol. Chest pressure, pain spreading to the arm or jaw, sweating or breathlessness need emergency help now.",
        "link": ("WHO: Cardiovascular diseases", WHO + "cardiovascular-diseases-(cvds)")},
    "cold and cough": {"words": ["cold", "cough", "sore throat", "खांसी", "जुकाम", "ಕೆಮ್ಮು", "ನೆಗಡಿ", "దగ్గు", "జలుబు", "இருமல்", "சளி"],
        "answer": "Rest, drink warm fluids, gargle with salt water for a sore throat and cover coughs. Antibiotics do not treat viral colds. See a doctor for a cough longer than 2 weeks, blood in sputum, breathing difficulty or high fever.",
        "link": ("WHO: Tuberculosis", WHO + "tuberculosis")},
    "stomach upset": {"words": ["diarrhea", "diarrhoea", "vomit", "stomach", "loose motion", "पेट", "दस्त", "ಹೊಟ್ಟೆ", "కడుపు", "வயிறு"],
        "answer": "Sip oral rehydration solution (ORS) and clean water often, and eat light food. Get care for blood in stool, severe pain, very little urine, drowsiness, or symptoms lasting more than 2 days. Children and older people dehydrate quickly.",
        "link": ("WHO: Diarrhoeal disease", WHO + "diarrhoeal-disease")},
    "stress and sleep": {"words": ["stress", "sleep", "anxiety", "depress", "तनाव", "नींद", "ಒತ್ತಡ", "ನಿದ್ರೆ", "ఒత్తిడి", "నిద్ర", "மன அழுத்தம்", "தூக்கம்"],
        "answer": "Keep regular sleep hours, reduce screens before bed, stay active and talk to someone you trust. If low mood or worry lasts more than 2 weeks, speak to a professional. In India you can call Tele-MANAS on 14416.",
        "link": ("WHO: Mental health", WHO + "mental-health-strengthening-our-response")},
    "healthy eating": {"words": ["diet", "food", "nutrition", "weight", "water", "आहार", "ಆಹಾರ", "ఆహారం", "உணவு"],
        "answer": "Fill half your plate with vegetables and fruit, include pulses or other protein, choose whole grains, and limit salt, sugar and fried food. Drink water through the day. Talk to a dietitian if you have a medical condition.",
        "link": ("WHO: Healthy diet", WHO + "healthy-diet")},
}

# Videos whose titles name the hospital. Doctors can add more from the app.
SEED_VIDEOS = [
    ("heart health", "First aid in heart attack", "https://www.youtube.com/watch?v=WDh0LdqCeYg", "Apollo Hospitals"),
    ("blood pressure", "Effective ways to prevent high blood pressure", "https://www.youtube.com/watch?v=5QhrSZD_Wi4", "Apollo Hospitals"),
    ("diabetes", "Preventive measures to control diabetes", "https://www.youtube.com/watch?v=EbtygA89l9g", "Apollo Hospitals"),
]

SAFETY_NOTE = {
    "en": "General information only, not a diagnosis or prescription. Ask a doctor about your own condition.",
    "hi": "यह केवल सामान्य जानकारी है, निदान या दवा की सलाह नहीं। अपनी स्थिति के लिए डॉक्टर से पूछें।",
    "kn": "ಇದು ಸಾಮಾನ್ಯ ಮಾಹಿತಿ ಮಾತ್ರ, ರೋಗನಿರ್ಣಯ ಅಥವಾ ಔಷಧ ಸಲಹೆ ಅಲ್ಲ. ವೈದ್ಯರನ್ನು ಸಂಪರ್ಕಿಸಿ.",
    "te": "ఇది సాధారణ సమాచారం మాత్రమే, రోగ నిర్ధారణ లేదా మందుల సలహా కాదు. వైద్యుడిని సంప్రదించండి.",
    "ta": "இது பொதுவான தகவல் மட்டுமே, நோய் கண்டறிதல் அல்லது மருந்து ஆலோசனை அல்ல. மருத்துவரை அணுகவும்.",
}
NO_PRESCRIBING = {
    "en": "I can't diagnose conditions or suggest medicines or doses. A doctor needs to do that safely. I can help you book one.",
    "hi": "मैं बीमारी की पहचान या दवा और मात्रा नहीं बता सकता। इसके लिए डॉक्टर से मिलें। मैं अपॉइंटमेंट में मदद कर सकता हूँ।",
    "kn": "ನಾನು ರೋಗನಿರ್ಣಯ ಅಥವಾ ಔಷಧ ಮತ್ತು ಪ್ರಮಾಣವನ್ನು ಸೂಚಿಸಲಾರೆ. ದಯವಿಟ್ಟು ವೈದ್ಯರನ್ನು ಭೇಟಿ ಮಾಡಿ.",
    "te": "నేను రోగ నిర్ధారణ చేయలేను, మందులు లేదా మోతాదు సూచించలేను. దయచేసి వైద్యుడిని సంప్రదించండి.",
    "ta": "என்னால் நோயைக் கண்டறியவோ மருந்து அல்லது அளவைப் பரிந்துரைக்கவோ முடியாது. மருத்துவரை அணுகவும்.",
}
EMERGENCY_REPLY = {
    "en": "This may be an emergency. Call 108 for an ambulance or 112 now.",
    "hi": "यह आपात स्थिति हो सकती है। अभी एम्बुलेंस के लिए 108 या 112 पर कॉल करें।",
    "kn": "ಇದು ತುರ್ತು ಪರಿಸ್ಥಿತಿ ಇರಬಹುದು. ಈಗಲೇ 108 ಅಥವಾ 112 ಗೆ ಕರೆ ಮಾಡಿ.",
    "te": "ఇది అత్యవసర పరిస్థితి కావచ్చు. వెంటనే 108 లేదా 112 కు కాల్ చేయండి.",
    "ta": "இது அவசர நிலையாக இருக்கலாம். உடனே 108 அல்லது 112 ஐ அழைக்கவும்.",
}

# Symptom routing: keywords, specialty, and the clarifying questions asked before recommending doctors.
SYMPTOMS = [
    ("Cardiology", ["chest", "palpitation", "heart", "सीना", "ಎದೆ", "ఛాతీ", "நெஞ்சு"], ["Does the discomfort get worse when you walk or climb stairs?", "Do you also sweat or feel breathless?"]),
    ("Dermatology", ["skin", "rash", "itch", "acne", "hair", "त्वचा", "खुजली", "ಚರ್ಮ", "చర్మం", "தோல்"], ["Is the rash spreading?", "Did you start any new medicine, food or cream recently?"]),
    ("Orthopaedics", ["knee", "joint", "back pain", "bone", "shoulder", "fracture", "घुटन", "कमर", "ಮೊಣಕಾಲು", "మోకాలి", "முழங்கால்"], ["Did it start after a fall or injury?", "Is there swelling or difficulty moving it?"]),
    ("Neurology", ["headache", "migraine", "dizz", "numb", "memory", "सिर दर्द", "सिरदर्द", "ತಲೆನೋವು", "తలనొప్పి", "தலைவலி"], ["Did it start suddenly and severely?", "Any change in vision, speech or strength?"]),
    ("Pulmonology", ["cough", "wheez", "asthma", "breath", "खांसी", "ಕೆಮ್ಮು", "దగ్గు", "இருமல்"], ["Has the cough lasted more than two weeks?", "Is there blood in the sputum or weight loss?"]),
    ("Gastroenterology", ["stomach", "acidity", "vomit", "diarr", "constipation", "पेट", "ಹೊಟ್ಟೆ", "కడుపు", "வயிறு"], ["Is there blood in vomit or stool?", "Can you keep fluids down?"]),
    ("Gynaecology", ["period", "pregnan", "menstrua", "माहवारी", "गर्भ", "ಗರ್ಭ", "గర్భం", "கர்ப்பம்"], ["Could you be pregnant?", "Is there unusual bleeding or severe pain?"]),
    ("Paediatrics", ["my child", "my baby", "infant", "बच्चा", "ಮಗು", "పిల్ల", "குழந்தை"], ["Is the child feeding and drinking normally?", "Is the child unusually sleepy?"]),
    ("ENT", ["ear", "throat", "nose", "sinus", "कान", "गला", "ಕಿವಿ", "చెవి", "காது"], ["Is there hearing loss or discharge?", "Do you have trouble swallowing?"]),
    ("Psychiatry", ["anxiety", "depress", "stress", "panic", "sleep", "तनाव", "ಒತ್ತಡ", "ఒత్తిడి", "மன அழுத்தம்"], ["Has this affected work, study or daily life?", "Have you had thoughts of harming yourself?"]),
]
GENERAL_QUESTIONS = ["Do you have a fever?", "Do you have any long-term illness such as diabetes or high blood pressure?"]

# Phrase order: en, hi, kn, te, ta. Used for offline translation of common consultation sentences.
PHRASE_LANGS = ["en", "hi", "kn", "te", "ta"]
PHRASES = [
    ("doctor", ["What problem are you having?", "आपको क्या तकलीफ़ है?", "ನಿಮಗೆ ಏನು ತೊಂದರೆ ಇದೆ?", "మీకు ఏ సమస్య ఉంది?", "உங்களுக்கு என்ன பிரச்சனை?"]),
    ("doctor", ["Where does it hurt?", "दर्द कहाँ हो रहा है?", "ಎಲ್ಲಿ ನೋವಾಗುತ್ತಿದೆ?", "ఎక్కడ నొప్పిగా ఉంది?", "எங்கே வலிக்கிறது?"]),
    ("doctor", ["Since when do you have this?", "यह कब से है?", "ಇದು ಯಾವಾಗಿನಿಂದ ಇದೆ?", "ఇది ఎప్పటి నుండి ఉంది?", "இது எப்போதிலிருந்து இருக்கிறது?"]),
    ("doctor", ["Do you have a fever?", "क्या आपको बुखार है?", "ನಿಮಗೆ ಜ್ವರ ಇದೆಯೇ?", "మీకు జ్వరం ఉందా?", "உங்களுக்கு காய்ச்சல் இருக்கிறதா?"]),
    ("doctor", ["Are you allergic to any medicine?", "क्या आपको किसी दवा से एलर्जी है?", "ನಿಮಗೆ ಯಾವುದಾದರೂ ಔಷಧಿಯ ಅಲರ್ಜಿ ಇದೆಯೇ?", "మీకు ఏదైనా మందు పడదా?", "உங்களுக்கு ஏதேனும் மருந்து ஒவ்வாமை உள்ளதா?"]),
    ("doctor", ["Are you taking any medicines now?", "क्या आप अभी कोई दवा ले रहे हैं?", "ನೀವು ಈಗ ಯಾವುದಾದರೂ ಔಷಧಿ ತೆಗೆದುಕೊಳ್ಳುತ್ತಿದ್ದೀರಾ?", "మీరు ఇప్పుడు ఏవైనా మందులు వాడుతున్నారా?", "நீங்கள் இப்போது ஏதேனும் மருந்து சாப்பிடுகிறீர்களா?"]),
    ("doctor", ["Please take a deep breath.", "कृपया गहरी साँस लीजिए।", "ದಯವಿಟ್ಟು ದೀರ್ಘವಾಗಿ ಉಸಿರು ತೆಗೆದುಕೊಳ್ಳಿ.", "దయచేసి గట్టిగా ఊపిరి పీల్చండి.", "தயவுசெய்து ஆழமாக மூச்சு விடுங்கள்."]),
    ("doctor", ["Please get a blood test.", "कृपया खून की जाँच कराइए।", "ದಯವಿಟ್ಟು ರಕ್ತ ಪರೀಕ್ಷೆ ಮಾಡಿಸಿ.", "దయచేసి రక్త పరీక్ష చేయించుకోండి.", "தயவுசெய்து ரத்தப் பரிசோதனை செய்யுங்கள்."]),
    ("patient", ["I have a fever.", "मुझे बुखार है।", "ನನಗೆ ಜ್ವರ ಇದೆ.", "నాకు జ్వరం ఉంది.", "எனக்கு காய்ச்சல் இருக்கிறது."]),
    ("patient", ["I have a headache.", "मेरे सिर में दर्द है।", "ನನಗೆ ತಲೆನೋವು ಇದೆ.", "నాకు తలనొప్పి ఉంది.", "எனக்கு தலைவலி இருக்கிறது."]),
    ("patient", ["My stomach hurts.", "मेरे पेट में दर्द है।", "ನನಗೆ ಹೊಟ್ಟೆ ನೋವು ಇದೆ.", "నాకు కడుపు నొప్పిగా ఉంది.", "எனக்கு வயிறு வலிக்கிறது."]),
    ("patient", ["Yes.", "हाँ।", "ಹೌದು.", "అవును.", "ஆம்."]),
    ("patient", ["No.", "नहीं।", "ಇಲ್ಲ.", "లేదు.", "இல்லை."]),
    ("patient", ["Since two days.", "दो दिन से।", "ಎರಡು ದಿನಗಳಿಂದ.", "రెండు రోజుల నుండి.", "இரண்டு நாட்களாக."]),
    ("patient", ["Please say that again.", "कृपया दोबारा कहिए।", "ದಯವಿಟ್ಟು ಇನ್ನೊಮ್ಮೆ ಹೇಳಿ.", "దయచేసి మళ్ళీ చెప్పండి.", "தயவுசெய்து மீண்டும் சொல்லுங்கள்."]),
]

# Extra interpreter sentences are kept as data so more can be added without touching code.
_known = {row[0] for _, row in PHRASES}
PHRASES = list(PHRASES) + [(p["speaker"], [p["text"][code] for code in PHRASE_LANGS])
                           for p in json.loads((Path(__file__).parent / "phrases_extra.json").read_text(encoding="utf-8"))
                           if p["text"]["en"] not in _known]
DISEASES = json.loads((Path(__file__).parent / "diseases.json").read_text(encoding="utf-8"))

def find_disease(text: str):
    """The library condition whose longest name or alias appears in the text, with that length."""
    low, best, size = text.lower(), None, 0
    for item in DISEASES:
        for term in [item["name"], *item["aliases"]]:
            t = term.lower()
            found = re.search(rf"\b{re.escape(t)}\b", low) if t.isascii() else t in low
            if found and len(t) > size:
                best, size = item, len(t)
    return best, size
