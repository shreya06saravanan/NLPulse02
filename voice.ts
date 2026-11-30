// Hands-free voice mode: the app speaks, listens, and operates the screen. Phrases are in en, hi, kn, te, ta.
import { analyse, numberIn, urgentIn, LANGS } from "./health";
import { detectLanguage, isSpeaking, locale, manualMic, speak, stopSpeaking } from "./speech";
import C from "./content.json";

const Recognition: any = (globalThis as any).SpeechRecognition || (globalThis as any).webkitSpeechRecognition;
export type VoiceState = { on: boolean; status: "idle" | "listening" | "speaking"; said: string; heard: string; problem: string; numbers: boolean };
let state: VoiceState = { on: false, status: "idle", said: "", heard: "", problem: "", numbers: false };
const listeners = new Set<() => void>();
export const voiceStore = { get: () => state, subscribe: (f: () => void) => { listeners.add(f); return () => { listeners.delete(f); }; } };
const set = (change: Partial<VoiceState>) => { state = { ...state, ...change }; listeners.forEach((f) => f()); };

export const T: Record<string, string[]> = {
  welcome: ["Namaskara, and welcome to NLPulse. Would you like to continue with voice, or with buttons? Please say voice, or buttons.", "नमस्ते, NLPulse में आपका स्वागत है। क्या आप आवाज़ से आगे बढ़ना चाहेंगे या बटन से? कृपया आवाज़ या बटन कहिए।", "ನಮಸ್ಕಾರ, NLPulse ಗೆ ಸ್ವಾಗತ. ಧ್ವನಿಯಿಂದ ಮುಂದುವರಿಯುತ್ತೀರಾ ಅಥವಾ ಬಟನ್‌ಗಳಿಂದ? ದಯವಿಟ್ಟು ಧ್ವನಿ ಅಥವಾ ಬಟನ್ ಎಂದು ಹೇಳಿ.", "నమస్కారం, NLPulse కి స్వాగతం. వాయిస్‌తో కొనసాగుతారా లేక బటన్‌లతోనా? దయచేసి వాయిస్ లేదా బటన్ అని చెప్పండి.", "வணக்கம், NLPulse-க்கு வரவேற்கிறோம். குரல் மூலம் தொடர விரும்புகிறீர்களா அல்லது பொத்தான்கள் மூலமா? தயவுசெய்து குரல் அல்லது பொத்தான் என்று சொல்லுங்கள்."],
  language: ["Which language would you like? English, Hindi, Kannada, Telugu or Tamil.", "आप कौन सी भाषा चाहेंगे?", "ನಿಮಗೆ ಯಾವ ಭಾಷೆ ಬೇಕು?", "మీకు ఏ భాష కావాలి?", "உங்களுக்கு எந்த மொழி வேண்டும்?"],
  ready: ["Voice mode is on. Say home, doctors, visits, guide, translate, new report, my details, or emergency. Say numbers to choose anything on the screen, or help.", "आवाज़ मोड चालू है। होम, डॉक्टर, मुलाक़ात, गाइड, अनुवाद, रिपोर्ट या आपातकाल कहिए। स्क्रीन पर कुछ चुनने के लिए नंबर कहिए।", "ಧ್ವನಿ ಮೋಡ್ ಆನ್ ಆಗಿದೆ. ಮುಖಪುಟ, ವೈದ್ಯರು, ಭೇಟಿಗಳು, ಮಾರ್ಗದರ್ಶಿ, ಅನುವಾದ, ವರದಿ ಅಥವಾ ತುರ್ತು ಎಂದು ಹೇಳಿ. ಪರದೆಯ ಮೇಲೆ ಆಯ್ಕೆ ಮಾಡಲು ಸಂಖ್ಯೆ ಎಂದು ಹೇಳಿ.", "వాయిస్ మోడ్ ఆన్‌లో ఉంది. హోమ్, వైద్యులు, సందర్శనలు, మార్గదర్శి, అనువాదం, నివేదిక లేదా అత్యవసరం అని చెప్పండి. స్క్రీన్‌పై ఎంచుకోవడానికి సంఖ్యలు అని చెప్పండి.", "குரல் முறை இயங்குகிறது. முகப்பு, மருத்துவர்கள், சந்திப்புகள், வழிகாட்டி, மொழிபெயர்ப்பு, அறிக்கை அல்லது அவசரம் என்று சொல்லுங்கள். திரையில் தேர்வு செய்ய எண்கள் என்று சொல்லுங்கள்."],
  manual: ["Of course. Please use the buttons. Tap the microphone whenever you want me.", "ज़रूर। कृपया बटन इस्तेमाल करें।", "ಖಂಡಿತ. ದಯವಿಟ್ಟು ಬಟನ್‌ಗಳನ್ನು ಬಳಸಿ.", "తప్పకుండా. దయచేసి బటన్‌లు ఉపయోగించండి.", "நிச்சயமாக. பொத்தான்களைப் பயன்படுத்துங்கள்."],
  sorry: ["Sorry, I did not catch that. Please say help, or numbers.", "माफ़ कीजिए, समझ नहीं आया। मदद या नंबर कहिए।", "ಕ್ಷಮಿಸಿ, ಅರ್ಥವಾಗಲಿಲ್ಲ. ಸಹಾಯ ಅಥವಾ ಸಂಖ್ಯೆ ಎಂದು ಹೇಳಿ.", "క్షమించండి, అర్థం కాలేదు. సహాయం లేదా సంఖ్యలు అని చెప్పండి.", "மன்னிக்கவும், புரியவில்லை. உதவி அல்லது எண்கள் என்று சொல்லுங்கள்."],
  sure: ["Shall I do this? Say yes or no.", "क्या मैं यह करूँ? हाँ या नहीं कहिए।", "ಇದನ್ನು ಮಾಡಲೇ? ಹೌದು ಅಥವಾ ಇಲ್ಲ ಎಂದು ಹೇಳಿ.", "ఇది చేయమంటారా? అవును లేదా కాదు అని చెప్పండి.", "இதைச் செய்யட்டுமா? ஆம் அல்லது இல்லை என்று சொல்லுங்கள்."],
  ok: ["Okay.", "ठीक है।", "ಸರಿ.", "సరే.", "சரி."],
  who: ["Who am I helping today?", "आज मैं किसकी मदद करूँ?", "ಇಂದು ನಾನು ಯಾರಿಗೆ ಸಹಾಯ ಮಾಡಲಿ?", "ఈ రోజు నేను ఎవరికి సహాయం చేయాలి?", "இன்று நான் யாருக்கு உதவ வேண்டும்?"],
  tell: ["Please tell me what is troubling you.", "कृपया बताइए आपको क्या तकलीफ़ है।", "ದಯವಿಟ್ಟು ನಿಮ್ಮ ತೊಂದರೆ ತಿಳಿಸಿ.", "దయచేసి మీ సమస్య చెప్పండి.", "தயவுசெய்து உங்கள் பிரச்சனையைச் சொல்லுங்கள்."],
  howLong: ["Since how long? For example, two days.", "यह कब से है? जैसे, दो दिन।", "ಎಷ್ಟು ದಿನಗಳಿಂದ? ಉದಾಹರಣೆಗೆ, ಎರಡು ದಿನ.", "ఎంత కాలంగా? ఉదాహరణకు, రెండు రోజులు.", "எவ்வளவு நாட்களாக? உதாரணமாக, இரண்டு நாள்."],
  howBad: ["How bad is it? Mild, moderate or severe?", "तकलीफ़ कितनी है? हल्का, मध्यम या बहुत?", "ಎಷ್ಟು ತೀವ್ರ? ಸ್ವಲ್ಪ, ಮಧ್ಯಮ ಅಥವಾ ತುಂಬಾ?", "ఎంత తీవ్రంగా ఉంది? కొద్దిగా, మధ్యస్థంగా లేదా చాలా?", "எவ்வளவு தீவிரம்? லேசான, மிதமான அல்லது கடுமை?"],
  more: ["Is there anything else? Say it, or say no.", "और कुछ? बताइए, या नहीं कहिए।", "ಬೇರೆ ಏನಾದರೂ ಇದೆಯೇ? ಹೇಳಿ, ಅಥವಾ ಇಲ್ಲ ಎನ್ನಿ.", "ఇంకేమైనా ఉందా? చెప్పండి, లేదా లేదు అనండి.", "வேறு ஏதாவது உள்ளதா? சொல்லுங்கள், அல்லது இல்லை என்று சொல்லுங்கள்."],
  correct: ["Is this correct? Say yes or no.", "क्या यह सही है? हाँ या नहीं कहिए।", "ಇದು ಸರಿಯೇ? ಹೌದು ಅಥವಾ ಇಲ್ಲ ಎಂದು ಹೇಳಿ.", "ఇది సరైనదేనా? అవును లేదా కాదు అని చెప్పండి.", "இது சரியா? ஆம் அல்லது இல்லை என்று சொல்லுங்கள்."],
  youSaid: ["You said", "आपने कहा", "ನೀವು ಹೇಳಿದ್ದು", "మీరు చెప్పింది", "நீங்கள் சொன்னது"],
  signin: ["Say new account to register, my account to continue, demo patient, or demo doctor.", "नया खाता, मेरा खाता, डेमो मरीज़, या डेमो डॉक्टर कहिए।", "ಹೊಸ ಖಾತೆ, ನನ್ನ ಖಾತೆ, ಡೆಮೊ ರೋಗಿ, ಅಥವಾ ಡೆಮೊ ವೈದ್ಯ ಎಂದು ಹೇಳಿ.", "కొత్త ఖాతా, నా ఖాతా, డెమో రోగి, లేదా డెమో డాక్టర్ అని చెప్పండి.", "புதிய கணக்கு, என் கணக்கு, டெமோ நோயாளி, அல்லது டெமோ மருத்துவர் என்று சொல்லுங்கள்."],
  name: ["What is your name?", "आपका नाम क्या है?", "ನಿಮ್ಮ ಹೆಸರೇನು?", "మీ పేరు ఏమిటి?", "உங்கள் பெயர் என்ன?"],
  age: ["How old are you?", "आपकी उम्र क्या है?", "ನಿಮ್ಮ ವಯಸ್ಸು ಎಷ್ಟು?", "మీ వయస్సు ఎంత?", "உங்கள் வயது என்ன?"],
  gender: ["Are you male, female, or other?", "आप पुरुष हैं, महिला, या अन्य?", "ನೀವು ಪುರುಷ, ಮಹಿಳೆ ಅಥವಾ ಇತರೆ?", "మీరు పురుషుడా, స్త్రీనా, లేక ఇతరమా?", "நீங்கள் ஆண், பெண், அல்லது பிற?"],
  conditions: ["Do you have any ongoing illness? Say it, or say no.", "क्या आपको कोई पुरानी बीमारी है? बताइए, या नहीं कहिए।", "ಯಾವುದಾದರೂ ದೀರ್ಘಕಾಲದ ಕಾಯಿಲೆ ಇದೆಯೇ? ಹೇಳಿ, ಅಥವಾ ಇಲ್ಲ ಎನ್ನಿ.", "ఏదైనా దీర్ఘకాలిక వ్యాధి ఉందా? చెప్పండి, లేదా లేదు అనండి.", "ஏதேனும் நீண்டகால நோய் உள்ளதா? சொல்லுங்கள், அல்லது இல்லை என்று சொல்லுங்கள்."],
  disabilities: ["Do you have any disability? Say it, or say no.", "क्या कोई विकलांगता है? बताइए, या नहीं कहिए।", "ಯಾವುದಾದರೂ ಅಂಗವೈಕಲ್ಯ ಇದೆಯೇ? ಹೇಳಿ, ಅಥವಾ ಇಲ್ಲ ಎನ್ನಿ.", "ఏదైనా వైకల్యం ఉందా? చెప్పండి, లేదా లేదు అనండి.", "ஏதேனும் மாற்றுத்திறன் உள்ளதா? சொல்லுங்கள், அல்லது இல்லை என்று சொல்லுங்கள்."],
  medications: ["Which medicines do you take now? Say them, or say no.", "अभी कौन सी दवाइयाँ लेते हैं? बताइए, या नहीं कहिए।", "ಈಗ ಯಾವ ಔಷಧಿ ತೆಗೆದುಕೊಳ್ಳುತ್ತೀರಿ? ಹೇಳಿ, ಅಥವಾ ಇಲ್ಲ ಎನ್ನಿ.", "ప్రస్తుతం ఏ మందులు వాడుతున్నారు? చెప్పండి, లేదా లేదు అనండి.", "இப்போது என்ன மருந்துகள் எடுக்கிறீர்கள்? சொல்லுங்கள், அல்லது இல்லை என்று சொல்லுங்கள்."],
  allergies: ["Any medicine allergy? Say it, or say no.", "किसी दवा से एलर्जी है? बताइए, या नहीं कहिए।", "ಯಾವುದಾದರೂ ಔಷಧಿ ಅಲರ್ಜಿ ಇದೆಯೇ? ಹೇಳಿ, ಅಥವಾ ಇಲ್ಲ ಎನ್ನಿ.", "ఏదైనా మందు అలెర్జీ ఉందా? చెప్పండి, లేదా లేదు అనండి.", "ஏதேனும் மருந்து ஒவ்வாமை உள்ளதா? சொல்லுங்கள், அல்லது இல்லை என்று சொல்லுங்கள்."],
  consent: ["Do you agree to the terms, and to saving your health details on this device? Say yes or no.", "क्या आप शर्तें मानते हैं और अपनी जानकारी इस उपकरण पर सहेजने को सहमत हैं? हाँ या नहीं कहिए।", "ನಿಯಮಗಳಿಗೆ ಮತ್ತು ನಿಮ್ಮ ಆರೋಗ್ಯ ವಿವರವನ್ನು ಈ ಸಾಧನದಲ್ಲಿ ಉಳಿಸಲು ಒಪ್ಪುತ್ತೀರಾ? ಹೌದು ಅಥವಾ ಇಲ್ಲ.", "నిబంధనలకు, మీ ఆరోగ్య వివరాలు ఈ పరికరంలో భద్రపరచడానికి అంగీకరిస్తారా? అవును లేదా కాదు.", "விதிமுறைகளுக்கும், உங்கள் விவரங்களை இந்தச் சாதனத்தில் சேமிக்கவும் ஒப்புக்கொள்கிறீர்களா? ஆம் அல்லது இல்லை."],
  time: ["Say the number of the time you want.", "जो समय चाहिए उसका नंबर कहिए।", "ನಿಮಗೆ ಬೇಕಾದ ಸಮಯದ ಸಂಖ್ಯೆ ಹೇಳಿ.", "మీకు కావలసిన సమయం సంఖ్య చెప్పండి.", "உங்களுக்கு வேண்டிய நேரத்தின் எண்ணைச் சொல்லுங்கள்."],
  share: ["May I share your report and health details with this doctor? Say yes or no.", "क्या आपकी रिपोर्ट और जानकारी इस डॉक्टर को भेजूँ? हाँ या नहीं कहिए।", "ನಿಮ್ಮ ವರದಿ ಮತ್ತು ವಿವರಗಳನ್ನು ಈ ವೈದ್ಯರೊಂದಿಗೆ ಹಂಚಲೇ? ಹೌದು ಅಥವಾ ಇಲ್ಲ.", "మీ నివేదిక, వివరాలు ఈ డాక్టర్‌తో పంచుకోవచ్చా? అవును లేదా కాదు.", "உங்கள் அறிக்கையையும் விவரங்களையும் இந்த மருத்துவருடன் பகிரலாமா? ஆம் அல்லது இல்லை."],
  pay: ["This is a test payment. No real money moves. Shall I pay now? Say yes or no.", "यह परीक्षण भुगतान है, असली पैसा नहीं कटेगा। भुगतान करूँ? हाँ या नहीं।", "ಇದು ಪರೀಕ್ಷಾ ಪಾವತಿ, ನಿಜವಾದ ಹಣ ಹೋಗುವುದಿಲ್ಲ. ಪಾವತಿಸಲೇ? ಹೌದು ಅಥವಾ ಇಲ್ಲ.", "ఇది పరీక్ష చెల్లింపు, నిజమైన డబ్బు పోదు. చెల్లించమంటారా? అవును లేదా కాదు.", "இது சோதனைக் கட்டணம், உண்மையான பணம் போகாது. செலுத்தட்டுமா? ஆம் அல்லது இல்லை."],
  booked: ["Your appointment is booked.", "आपकी मुलाक़ात बुक हो गई है।", "ನಿಮ್ಮ ಭೇಟಿ ಕಾಯ್ದಿರಿಸಲಾಗಿದೆ.", "మీ అపాయింట్‌మెంట్ బుక్ అయింది.", "உங்கள் சந்திப்பு பதிவு செய்யப்பட்டது."],
};
export const say1 = (key: string, lang: string) => T[key][Math.max(0, LANGS.indexOf(lang as any))];

const words = (list: string) => new RegExp(list.split("|").map((w) => (/^[a-z]/.test(w) ? `\\b${w}\\b` : w)).join("|"), "i");
const NO = words("no|nope|not|wrong|incorrect|नहीं|गलत|ಇಲ್ಲ|ಬೇಡ|ತಪ್ಪು|కాదు|లేదు|వద్దు|இல்லை|வேண்டாம்|தவறு");
const YES = words("yes|yeah|yep|ok|okay|correct|right|sure|haan|हाँ|हां|जी|सही|ठीक|ಹೌದು|ಸರಿ|అవును|సరే|ஆம்|ஆமா|சரி");
export const yesNo = (text: string): boolean | null => (NO.test(text) ? false : YES.test(text) ? true : null);
export const wantsVoice = words("voice|talk|speak|speaking|आवाज़|आवाज|ಧ್ವನಿ|ವಾಯ್ಸ್|వాయిస్|స్వరం|குரல்|வாய்ஸ்");
export const wantsButtons = words("button|buttons|manual|manually|touch|बटन|ಬಟನ್|బటన్|பொத்தான்|பட்டன்");
export const languageNamed = (text: string) => ([["en", "english|इंग्लिश|ಇಂಗ್ಲಿಷ್|ఇంగ్లీష్|ஆங்கிலம்"], ["hi", "hindi|हिंदी|हिन्दी|ಹಿಂದಿ|హிந்தி|இந்தி"], ["kn", "kannada|कन्नड़|ಕನ್ನಡ|కన్నడ|கன்னடம்"], ["te", "telugu|तेलुगु|తెలుగు|தெலுங்கு"], ["ta", "tamil|तमिल|தமிழ்|తమిళం"], ["ml", "malayalam|मलयालम|മലയാളം"], ["mr", "marathi|मराठी"], ["bn", "bengali|बंगाली|বাংলা|বাঙ্গালী"], ["gu", "gujarati|गुजराती|ગુજરાતી"]] as const).find(([, list]) => words(list).test(text))?.[0] || null;

const ROUTES: [string, RegExp][] = [
  ["/intake", words("new report|create report|symptom report|my symptoms|book|appointment|रिपोर्ट बनाओ|नई रिपोर्ट|अपॉइंटमेंट|ಹೊಸ ವರದಿ|ವರದಿ|ಅಪಾಯಿಂಟ್|నివేదిక|అపాయింట్|அறிக்கை|சந்திப்பு பதிவு")],
  ["/details", words("my details|patient details|health record|my history|मेरी जानकारी|ವಿವರಗಳು|ನನ್ನ ವಿವರ|వివరాలు|விவரங்கள்")],
  ["/visits", words("visits|visit|my appointments|मुलाक़ात|ಭೇಟಿ|సందర్శన|சந்திப்புகள்")],
  ["/doctors", words("doctors|doctor list|डॉक्टर|ವೈದ್ಯರು|వైద్యులు|மருத்துவர்கள்")],
  ["/guide", words("guide|health question|library|गाइड|मार्गदर्शन|ಮಾರ್ಗದರ್ಶಿ|మార్గదర్శి|வழிகாட்டி")],
  ["/translate", words("translate|translator|अनुवाद|ಅನುವಾದ|అనువాదం|மொழிபெயர்ப்பு")],
  ["/patients", words("patients|patient records|रोगी सूची|ರೋಗಿಗಳು|రోగులు|நோயாளிகள்")],
  ["/practice", words("my profile|availability|ಪ್ರೊಫೈಲ್|ప్రొఫైల్")],
  ["/account", words("account|settings|खाता|ಖಾತೆ|ఖాతా|கணக்கு")],
  ["/", words("home|schedule|होम|ಮುಖಪುಟ|హోమ్|முகப்பு")],
];

/** Lets the app handle sentences that are not screen commands, such as a health question. */
export const hooks: { free?: (text: string) => Promise<boolean> } = {};
class Stopped extends Error {}
let generation = 0, recognition: any = null, flows = 0;
let lang = "en";
export const setVoiceLanguage = (l: string) => { lang = l; };
export const voiceLanguage = () => lang;
const wait = (ms: number) => new Promise((r) => setTimeout(r, ms));

export function say(text: string, language = lang): Promise<void> {
  recognition?.abort();
  set({ said: text, status: "speaking" });
  return new Promise((resolve) => {
    let timer: any;
    const finish = () => { clearTimeout(timer); set({ status: "idle" }); setTimeout(resolve, 250); };
    timer = setTimeout(finish, 4000 + text.length * 110); // in case the browser never reports the end
    if (!speak(text, language, finish)) { set({ problem: "This device has no voice for that language. Read the words on screen." }); setTimeout(finish, 2500); }
  });
}
export function hear(language = lang): Promise<string> {
  return new Promise((resolve) => {
    if (!Recognition) { set({ problem: "This browser has no voice input. Please use Chrome or Edge." }); resolve(""); return; }
    const r = new Recognition(); recognition = r; r.lang = locale(language);
    let text = "";
    r.onresult = (e: any) => { text = Array.from(e.results).map((x: any) => x[0].transcript).join(" "); set({ heard: text }); };
    r.onerror = (e: any) => { if (e.error === "not-allowed" || e.error === "service-not-allowed") { set({ problem: "The microphone is blocked. Allow it in the browser, then turn voice on again." }); stopVoice(); } else if (e.error === "network") set({ problem: "Voice recognition needs internet." }); };
    r.onend = () => {
      if (recognition === r) recognition = null;
      set({ status: "idle" });
      const heard = text.trim();
      if (heard) {
        const detected = detectLanguage(heard, language);
        if (detected !== language) {
          lang = detected;
          window.dispatchEvent(new CustomEvent("voice-language", { detail: detected }));
        }
      }
      resolve(heard);
    };
    set({ status: "listening", heard: "" });
    try { r.start(); } catch { resolve(""); }
  });
}
/** Ask a question and wait for an answer, repeating politely. Throws if the person says stop. */
export function cancelFlow() { generation++; recognition?.abort(); stopSpeaking(); }
export async function ask(question: string, language = lang, tries = 3): Promise<string> {
  const mine = generation;
  let activeLanguage = language;
  for (let i = 0; i < tries; i++) {
    await say(question, activeLanguage);
    if (mine !== generation) throw new Stopped();
    const answer = await hear(activeLanguage);
    activeLanguage = lang || activeLanguage;
    if (STOP_COMMAND.test(clean(answer))) { stopVoice(); throw new Stopped(); }
    if (mine !== generation) throw new Stopped();
    // The word "emergency" or "ambulance" leaves any conversation at once.
    if (answer.split(" ").length <= 3 && /emergency|ambulance|एम्बुलेंस|आपातकाल|ಆಂಬ್ಯುಲೆನ್ಸ್|ತುರ್ತು|అంబులెన్స్|అత్యవసర|ஆம்புலன்ஸ்|அவசர/i.test(answer)) { location.hash = "/emergency"; speak((C.emergencyReply as any)[language] || C.emergencyReply.en, language); throw new Stopped(); }
    if (answer) return answer;
  }
  return "";
}
export async function confirmByVoice(question: string, language = lang) { return yesNo(await ask(question, language)) === true; }

/** Run a spoken conversation; the command listener waits until it ends. */
export async function flow(task: () => Promise<void>) {
  generation++; recognition?.abort(); flows++;
  try { await task(); } catch (e) { if (!(e instanceof Stopped)) set({ problem: (e as Error).message }); }
  finally { flows--; }
}

// ---------- operating the screen by voice ----------
const root = () => document.querySelector('[role="dialog"]') || document.body;
const visible = (el: Element) => { const r = el.getBoundingClientRect(); return r.width > 0 && r.height > 0 && getComputedStyle(el).visibility !== "hidden"; };
export const targets = () => Array.from(root().querySelectorAll<HTMLElement>("a[href], button, input, select, textarea, summary")).filter((el) => visible(el) && !(el as any).disabled && !el.closest("[data-voice-ui]"));
const nameOf = (el: HTMLElement) => (el.getAttribute("aria-label") || (el as HTMLInputElement).labels?.[0]?.innerText || el.innerText || el.getAttribute("placeholder") || "").replace(/\s+/g, " ").trim();
const clean = (s: string) => s.toLowerCase().replace(/[^\p{L}\p{M}\p{N} ]/gu, " ").replace(/\s+/g, " ").trim();
const STOP_COMMAND = /^(?:stop|stop now|please stop|stop listening|stop assistant|cancel|cancel voice|halt|रुको|रुकिए|बंद करो|नहीं सुनना|ನಿಲ್ಲಿಸಿ|ಸಾಕು|ಆಪಿಸಿ|ఆపు|ఆపండి|ఆపేయి|నిలిపివేయి|நிறுத்து|நிறுத்துங்கள்|போதும்)$/i;
const RISKY = /cancel|sign out|pay|finalise|clear|remove|delete/i;

function typeInto(el: HTMLInputElement | HTMLTextAreaElement | HTMLSelectElement, value: string) {
  if (el instanceof HTMLSelectElement) {
    const option = Array.from(el.options).find((o) => clean(o.text).includes(clean(value)));
    if (!option) return false;
    value = option.value;
  }
  const proto = Object.getPrototypeOf(el);
  Object.getOwnPropertyDescriptor(proto, "value")!.set!.call(el, value); // lets React notice the change
  el.dispatchEvent(new Event("input", { bubbles: true })); el.dispatchEvent(new Event("change", { bubbles: true }));
  return true;
}
async function press(el: HTMLElement) {
  const name = nameOf(el);
  if (el.matches("input:not([type=checkbox]):not([type=radio]), textarea, select")) {
    el.focus(); el.scrollIntoView({ block: "center" });
    const value = await ask(name || "Please say the value");
    if (value && !typeInto(el as HTMLInputElement, value.replace(/[.।]$/, ""))) await say("That choice is not in the list.", "en");
    return;
  }
  if (RISKY.test(name) && !(await confirmByVoice(`${name}. ${say1("sure", lang)}`))) return say(say1("ok", lang));
  el.scrollIntoView({ block: "center" }); el.click();
  await say(say1("ok", lang));
}

export async function command(text: string, onEmergency = () => { location.hash = "/emergency"; }) {
  const said = clean(text);
  if (!said) return;
  if (STOP_COMMAND.test(said)) { stopVoice(); return; }
  if (urgentIn(text, C.redFlags)) {
    onEmergency();
    if (/call|ambulance|एम्बुलेंस|ಆಂಬ್ಯುಲೆನ್ಸ್|అంబులెన్స్|ஆம்புலன்ஸ்/i.test(text) && (await confirmByVoice(`${(C.emergencyReply as any)[lang] || C.emergencyReply.en} ${say1("sure", lang)}`))) { location.href = "tel:108"; return; }
    return say((C.emergencyReply as any)[lang] || C.emergencyReply.en);
  }
  if (words("stop voice|use buttons|voice off|manual mode|ಬಟನ್ ಬಳಸಿ|बटन मोड|బటన్ మోడ్|பொத்தான் முறை").test(said)) { stopVoice(); return; }
  const chosen = languageNamed(said);
  if (chosen && words("language|speak|भाषा|ಭಾಷೆ|భాష|மொழி").test(said)) { window.dispatchEvent(new CustomEvent("voice-language", { detail: chosen })); setVoiceLanguage(chosen); return say(say1("ready", chosen), chosen); }
  // A longer sentence describing symptoms is a health problem, not a screen command.
  if (said.split(" ").length > 3 && analyse(text, lang).symptoms.length && (await hooks.free?.(text))) return;
  const short = said.split(" ").length <= 3;
  if (short && words("help|मदद|ಸಹಾಯ|సహాయం|உதவி").test(said)) return say(say1("ready", lang));
  if (words("numbers|number list|show numbers|नंबर|ಸಂಖ್ಯೆ|సంఖ్యలు|எண்கள்").test(said) && numberIn(said) === null) { set({ numbers: true }); return say(say1("ok", lang)); }
  if (state.numbers) {
    const n = numberIn(said);
    const el = n ? targets()[n - 1] : null;
    if (el) { set({ numbers: false }); return press(el); }
    if (words("hide|close|बंद|ಮುಚ್ಚಿ|మూసి|மூடு").test(said)) return set({ numbers: false });
  }
  if (short && /^(please )?(go )?back( please)?$|वापस|ಹಿಂದೆ|వెనక్కి|பின்/.test(said)) { const close = document.querySelector<HTMLElement>('[role="dialog"] [aria-label="Close"]'); if (close) close.click(); else history.back(); return; }
  if (short && /^(scroll )?down$|scroll down|नीचे|ಕೆಳಗೆ|కిందికి|கீழே/.test(said)) return window.scrollBy({ top: innerHeight * 0.7, behavior: "smooth" });
  if (short && /^(scroll )?up$|scroll up|ऊपर|ಮೇಲೆ|పైకి|மேலே/.test(said)) return window.scrollBy({ top: -innerHeight * 0.7, behavior: "smooth" });
  if (short && words("read|read page|पढ़ो|पढ़िए|ಓದಿ|చదవండి|படி").test(said)) return say((document.querySelector('[role="dialog"]') || document.querySelector("main") as any).innerText.slice(0, 900));
  if (words("switch profile|switch person|change person|change profile|who am i helping|प्रोफ़ाइल बदलो|ವ್ಯಕ್ತಿ ಬದಲಿಸಿ|వ్యక్తిని మార్చు|நபரை மாற்று").test(said)) { window.dispatchEvent(new Event("who-today")); return; }
  const typing = /^(?:type|write|enter)\s+(.+)/i.exec(text.trim());
  const focused = document.activeElement as HTMLInputElement;
  if (typing && focused?.matches("input, textarea, select")) { typeInto(focused, typing[1]); return say(say1("ok", lang)); }

  // A visible button or link whose name was spoken wins over general navigation.
  const items = targets().map((el) => ({ el, name: clean(nameOf(el)) })).filter((x) => x.name.length > 1);
  const exact = items.find((x) => x.name === said);
  if (exact) return press(exact.el);
  const route = ROUTES.find(([, r]) => r.test(said));
  if (route) { location.hash = route[0]; return say(say1("ok", lang)); }
  const partial = said.length > 3 && items.filter((x) => x.name.includes(said) || (x.name.length > 3 && said.includes(x.name))).sort((a, b) => b.name.length - a.name.length)[0];
  if (partial) return press(partial.el);
  if (said.split(" ").length > 2 && (await hooks.free?.(text))) return;
  return say(say1("sorry", lang));
}

async function loop() {
  const mine = generation;
  while (state.on) {
    if (flows || isSpeaking() || document.hidden || Date.now() - manualMic.active < 60000) { await wait(500); continue; }
    const text = await hear();
    if (!state.on) break;
    if (flows || manualMic.active) continue;
    if (text) await flow(() => command(text));
    else await wait(mine === generation ? 400 : 800);
  }
}
if (typeof window !== "undefined") {
  window.addEventListener("manual-mic", () => recognition?.abort());
  window.addEventListener("voice-stop", () => stopVoice());
}

export function startVoice() { if (!state.on) { set({ on: true, problem: "" }); loop(); } }
export function stopVoice() {
  generation++;
  set({ on: false, numbers: false, status: "idle", heard: "" });
  recognition?.abort();
  manualMic.stop();
  stopSpeaking();
}
export const hideNumbers = () => set({ numbers: false });
