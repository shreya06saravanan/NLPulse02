// Offline multilingual symptom understanding and bilingual intake reports. Order of every list: en, hi, kn, te, ta.

export const LANGS = ["en", "hi", "kn", "te", "ta"] as const;
const at = (lang: string) => Math.max(0, LANGS.indexOf(lang as any));
export const LANGUAGE_NAMES: Record<string, string> = { en: "English", hi: "Hindi", kn: "Kannada", te: "Telugu", ta: "Tamil", ml: "Malayalam", mr: "Marathi", bn: "Bengali", gu: "Gujarati" };

// Each symptom: display names, then spoken variants (any language) used for recognition.
const S: [string, string[], string][] = [
  ["fever", ["Fever", "बुखार", "ಜ್ವರ", "జ్వరం", "காய்ச்சல்"], "fever|temperature|bukhar|bukhaar|jwar|jwara|kaichal|காய்ச்ச|ತಾಪ|జ్వర"],
  ["cough", ["Cough", "खांसी", "ಕೆಮ್ಮು", "దగ్గు", "இருமல்"], "cough|khansi|khaansi|kemmu|daggu|irumal|खाँसी|ಕೆಮ್ಮ|దగ్గ|இரும"],
  ["cold", ["Cold or runny nose", "जुकाम", "ನೆಗಡಿ", "జలుబు", "சளி"], "cold|runny nose|blocked nose|sneez|सर्दी|ಶೀತ|ముక్కు కార|சளி|தும்ம"],
  ["sore", ["Sore throat", "गले में दर्द", "ಗಂಟಲು ನೋವು", "గొంతు నొప్పి", "தொண்டை வலி"], "sore throat|throat pain|gala dard|gale me dard|gantalu|thonda vali|गले में खराश|गला दर्द|ಗಂಟಲು|ಗొంతు|தொண்டை"],
  ["headache", ["Headache", "सिर दर्द", "ತಲೆನೋವು", "తలనొప్పి", "தலைவலி"], "headache|head pain|migraine|sir dard|sir me dard|tale novu|thala noppi|thalai vali|सिरदर्द|सिर में दर्द|ತಲೆ ನೋವು|తల నొప్పి|தலை வலி"],
  ["dizzy", ["Dizziness", "चक्कर", "ತಲೆಸುತ್ತು", "కళ్ళు తిరగడం", "தலைச்சுற்றல்"], "dizz|giddy|giddiness|chakkar|tale suttu|thala suthudhu|తల తిరుగ|ಕళ్ళು ತಿರುಗ|தலை சுற்ற|மயக்கம்"],
  ["chest", ["Chest pain", "सीने में दर्द", "ಎದೆ ನೋವು", "ఛాతీ నొప్పి", "நெஞ்சு வலி"], "chest pain|chest tight|seene me dard|nenju vali|ede novu|gunde noppi|सीने में|छाती|ಎದೆ|ఛాతీ|గుండె నొప్పి|நெஞ்சு|மார்பு வலி"],
  ["breath", ["Difficulty breathing", "सांस लेने में तकलीफ़", "ಉಸಿರಾಟದ ತೊಂದರೆ", "శ్వాస తీసుకోవడంలో ఇబ్బంది", "மூச்சுத் திணறல்"], "breath|wheez|asthma|saans|moochu|usiraata|oopiri|साँस|सांस|ಉಸಿರ|ఊపిరಿ|శ్వాస|மூச்சு"],
  ["stomach", ["Stomach pain", "पेट दर्द", "ಹೊಟ್ಟೆ ನೋವು", "కడుపు నొప్పి", "வயிற்று வலி"], "stomach|abdominal|belly|tummy|pet dard|vayiru vali|hotte novu|kadupu noppi|पेट|ಹೊಟ್ಟೆ|కడుపు|வயிறு"],
  ["vomit", ["Vomiting or nausea", "उल्टी", "ವಾಂತಿ", "వాంతులు", "வாந்தி"], "vomit|nausea|ulti|ultee|vomiting|vaanti|vantulu|வாந்தி|उल्टी|उलटी|मतली|ವಾಂತಿ|వాంతి|வாந்தி|குமட்ட"],
  ["loose", ["Loose motions", "दस्त", "ಭೇದಿ", "విరేచనాలు", "வயிற்றுப்போக்கு"], "diarr|loose motion|loose motions|dast|bheदी|bhedi|virachanalu|வயிற்றுப்போக்கு|दस्त|ಭೇದಿ|అతిసార|வயிற்றுப்போக்கு|பேதி"],
  ["constipation", ["Constipation", "कब्ज़", "ಮಲಬದ್ಧತೆ", "మలబద్ధకం", "மலச்சிக்கல்"], "constipat|कब्ज|ಮಲಬದ್ಧ|మలబద్ధ|மலச்சிக்க"],
  ["acidity", ["Acidity or heartburn", "एसिडिटी", "ಎದೆಯುರಿ", "ఎసిడిటీ", "நெஞ்செரிச்சல்"], "acidity|heartburn|indigestion|एसिडिटी|जलन पेट|ಎದೆಯುರಿ|ఎసిడిటీ|நெஞ்செரிச்ச"],
  ["body", ["Body ache", "बदन दर्द", "ಮೈಕೈ ನೋವು", "ఒళ్ళు నొప్పులు", "உடல் வலி"], "body ache|body pain|badan dard|mai novu|ontlo noppi|udambu vali|बदन दर्द|शरीर में दर्द|ಮೈಕೈ|ಮೈ ನೋವು|ఒళ్ళు|ఒంటి నొప్పు|உடல் வலி|உடம்பு வலி"],
  ["joint", ["Joint or knee pain", "जोड़ों में दर्द", "ಕೀಲು ನೋವು", "కీళ్ల నొప్పి", "மூட்டு வலி"], "joint|knee|arthritis|घुटन|जोड़|ಮೊಣಕಾಲು|ಕೀಲು|మోకాలి|కీళ్ల|మోకాళ్ల|மூட்டு|முழங்கால்"],
  ["back", ["Back pain", "कमर दर्द", "ಬೆನ್ನು ನೋವು", "నడుము నొప్పి", "முதுகு வலி"], "back pain|backache|kamar dard|bennu novu|nadumu noppi|mudugu vali|कमर|पीठ|ಬೆನ್ನು|ಸೊಂಟ|నడుము|వెన్ను|முதுகு|இடுப்பு வலி"],
  ["tired", ["Tiredness or weakness", "थकान या कमज़ोरी", "ಸುಸ್ತು", "నీరసం", "சோர்வு"], "tired|weak|fatigue|थकान|कमजोरी|कमज़ोरी|ಸುಸ್ತು|ಆಯಾಸ|నీరసం|అలసట|சோர்வு|களைப்பு"],
  ["rash", ["Skin rash or itching", "त्वचा पर दाने या खुजली", "ಚರ್ಮದ ದದ್ದು ಅಥವಾ ತುರಿಕೆ", "దద్దుర్లు లేదా దురద", "தோல் தடிப்பு அல்லது அரிப்பு"], "rash|itch|allergy on skin|खुजली|दाने|ತುರಿಕೆ|ದದ್ದು|దురద|దద్దుర్|அரிப்பு|தடிப்பு"],
  ["swelling", ["Swelling", "सूजन", "ಊತ", "వాపు", "வீக்கம்"], "swell|सूजन|ಊತ|ಬಾವು|వాపు|வீக்க"],
  ["urine", ["Burning or frequent urination", "पेशाब में जलन", "ಮೂತ್ರದಲ್ಲಿ ಉರಿ", "మూత్రంలో మంట", "சிறுநீர் எரிச்சல்"], "urin|पेशाब|ಮೂತ್ರ|మూత్ర|சிறுநீர்"],
  ["bleeding", ["Bleeding", "खून बहना", "ರಕ್ತಸ್ರಾವ", "రక్తస్రావం", "ரத்தப்போக்கு"], "bleed|blood|खून|ರಕ್ತ|రక్త|ரத்த|இரத்த"],
  ["eye", ["Eye pain or redness", "आँख में दर्द या लाली", "ಕಣ್ಣಿನ ನೋವು", "కంటి నొప్పి", "கண் வலி"], "eye|आँख|आंख|ಕಣ್ಣ|కంటి|కళ్ళ నొప్పి|கண் "],
  ["ear", ["Ear pain", "कान में दर्द", "ಕಿವಿ ನೋವು", "చెవి నొప్పి", "காது வலி"], "ear pain|earache|hearing|कान |ಕಿವಿ|చెవి|காது"],
  ["tooth", ["Tooth pain", "दाँत दर्द", "ಹಲ್ಲು ನೋವು", "పంటి నొప్పి", "பல் வலி"], "tooth|teeth|दाँत|दांत|ಹಲ್ಲು|పంటి|పళ్ళ|பல் வலி"],
  ["sleep", ["Sleep problem", "नींद न आना", "ನಿದ್ರೆ ಬರುತ್ತಿಲ್ಲ", "నిద్ర పట్టకపోవడం", "தூக்கமின்மை"], "cannot sleep|can't sleep|not sleeping|no sleep|insomnia|sleep problem|नींद|ನಿದ್ರೆ|నిద్ర|தூக்க"],
  ["appetite", ["Loss of appetite", "भूख न लगना", "ಹಸಿವಿಲ್ಲ", "ఆకలి లేకపోవడం", "பசியின்மை"], "no appetite|loss of appetite|not hungry|भूख|ಹಸಿವ|ఆకలి|பசி"],
  ["worry", ["Worry, stress or low mood", "चिंता या उदासी", "ಚಿಂತೆ ಅಥವಾ ಒತ್ತಡ", "ఆందోళన లేదా ఒత్తిడి", "கவலை அல்லது மன அழுத்தம்"], "stress|anxi|depress|worried|panic|sad|तनाव|चिंता|उदास|ಒತ್ತಡ|ಚಿಂತೆ|ఒత్తిడి|ఆందోళన|கவலை|அழுத்தம்"],
  ["weight", ["Weight change", "वज़न में बदलाव", "ತೂಕ ಬದಲಾವಣೆ", "బరువు మార్పు", "எடை மாற்றம்"], "weight|वजन|वज़न|ತೂಕ|బరువు|எடை"],
  ["thirst", ["Excessive thirst", "बहुत प्यास", "ಅತಿಯಾದ ಬಾಯಾರಿಕೆ", "అధిక దాహం", "அதிக தாகம்"], "thirst|प्यास|ಬಾಯಾರಿಕೆ|దాహం|தாகம்"],
  ["palpitation", ["Fast heartbeat", "दिल की तेज़ धड़कन", "ಎದೆ ಬಡಿತ", "గుండె దడ", "படபடப்பு"], "palpitation|heart racing|धड़कन|ಎದೆ ಬಡಿತ|గుండె దడ|படபடப்பு"],
  ["numb", ["Numbness or tingling", "सुन्नपन", "ಮರಗಟ್ಟುವಿಕೆ", "తిమ్మిరి", "மரத்துப்போதல்"], "numb|tingl|सुन्न|झनझन|ಮರಗಟ್ಟ|ಜುಮ್|తిమ్మిర|மரத்து"],
  ["periods", ["Period problem", "माहवारी की समस्या", "ಮುಟ್ಟಿನ ತೊಂದರೆ", "నెలసరి సమస్య", "மாதவிடாய் பிரச்சனை"], "period|menstru|माहवारी|पीरियड|ಮುಟ್ಟ|నెలసరి|మాసిక|மாதவிடாய்"],
];

const UNITS: [string, string[], RegExp][] = [
  ["day", ["days", "दिन", "ದಿನ", "రోజులు", "நாட்கள்"], /days?\b|दिन|ದಿನ|రోజు|நாள|நாட்/],
  ["week", ["weeks", "हफ़्ते", "ವಾರ", "వారాలు", "வாரங்கள்"], /weeks?\b|हफ्त|हफ़्त|सप्ताह|ವಾರ|వారం|వారాల|வார/],
  ["month", ["months", "महीने", "ತಿಂಗಳು", "నెలలు", "மாதங்கள்"], /months?\b|महीन|ತಿಂಗಳ|నెలల|నెల రోజ|மாதங்க|மாதமாக/],
];
export const NUMBER_WORDS = [
  "one|एक|ಒಂದು|ఒక|ஒரு|ஒன்று", "two|दो|ಎರಡು|రెండు|இரண்டு|ரெண்டு", "three|तीन|ಮೂರು|మూడు|மூன்று|மூணு", "four|चार|ನಾಲ್ಕು|నాలుగు|நான்கு|நாலு",
  "five|पांच|पाँच|ಐದು|ఐదు|ஐந்து|அஞ்சு", "six|छह|छः|ಆರು|ఆరు|ஆறு", "seven|सात|ಏಳು|ఏడు|ஏழு", "eight|आठ|ಎಂಟು|ఎనిమిది|எட்டு", "nine|नौ|ಒಂಬತ್ತು|తొమ్మిది|ஒன்பது", "ten|दस|ಹತ್ತು|పది|பத்து"];
export function numberIn(text: string): number | null {
  const digits = /\d+/.exec(text);
  if (digits) return Number(digits[0]);
  const words = text.toLowerCase().split(/[\s.,]+/);
  for (let i = 0; i < NUMBER_WORDS.length; i++) if (NUMBER_WORDS[i].split("|").some((w) => words.some((x) => x === w || (w.charCodeAt(0) > 128 && x.startsWith(w))))) return i + 1;
  return null;
}
const SEVERITY: [string, string[], RegExp][] = [
  ["severe", ["Severe", "तेज़", "ತೀವ್ರ", "తీవ్రం", "கடுமை"], /severe|very bad|unbearable|a lot|बहुत|तेज|तेज़|ತೀವ್ರ|ತುಂಬಾ|ಜಾಸ್ತಿ|తీవ్ర|చాలా|ఎక్కువ|கடுமை|ரொம்ப|அதிக/],
  ["moderate", ["Moderate", "मध्यम", "ಮಧ್ಯಮ", "మధ్యస్థం", "மிதமான"], /moderate|medium|मध्यम|ಮಧ್ಯಮ|మధ్యస్థ|ஓரளவு|மிதமான/],
  ["mild", ["Mild", "हल्का", "ಸ್ವಲ್ಪ", "కొద్దిగా", "லேசான"], /mild|slight|little|हल्का|थोड़ा|ಸ್ವಲ್ಪ|ಸೌಮ್ಯ|కొద్ది|తేలిక|லேசா|கொஞ்சம்/],
];
const NEGATION = /\b(no|not|without|never|don't|dont|doesn't|haven't)\b|नहीं|ना ही|ಇಲ್ಲ|లేదు|లేవు|இல்லை|கிடையாது/;
const BREAKS = /[.,;!?।]|\bbut\b|\band\b|\balso\b|लेकिन|और|ಆದರೆ|ಮತ್ತು|కానీ|మరియు|ஆனால்|மற்றும்/;

export type Intake = { lang: string; words: string[]; symptoms: string[]; denied: string[]; amount: number | null; unit: string; severity: string; device?: string };

export function analyse(narrative: string, lang: string, earlier?: Intake): Intake {
  const result: Intake = earlier ? { ...earlier, words: [...earlier.words] } : { lang, words: [], symptoms: [], denied: [], amount: null, unit: "", severity: "" };
  result.words.push(narrative.trim());
  for (const clause of narrative.normalize("NFC").toLowerCase().split(BREAKS)) {
    for (const [id, names, variants] of S) {
      // Match the spoken variants and also the exact names shown in reports.
      const pattern = new RegExp([...variants.split("|"), ...names.slice(1)].map((v) => (/^[a-z]/.test(v) ? `\\b${v}` : v)).join("|").normalize("NFC"));
      const match = pattern.exec(clause);
      if (!match) continue;
      // A phrase such as "cannot sleep" is itself the symptom, so remove it before looking for a "not".
      const negated = NEGATION.test(clause.replace(match[0], " "));
      const list = negated ? result.denied : result.symptoms;
      if (!list.includes(id)) list.push(id);
    }
    const unit = UNITS.find(([, , r]) => r.test(clause));
    if (unit && numberIn(clause)) { result.amount = numberIn(clause); result.unit = unit[0]; }
    if (/yesterday|since last night|कल से|ನಿನ್ನೆ|నిన్న|நேற்று/.test(clause)) { result.amount = 1; result.unit = "day"; }
  }
  const severity = SEVERITY.find(([, , r]) => r.test(narrative.toLowerCase()));
  if (severity) result.severity = severity[0];
  result.denied = result.denied.filter((d) => !result.symptoms.includes(d));
  return result;
}

const LABELS: Record<string, string[]> = {
  title: ["Symptom report", "लक्षण रिपोर्ट", "ರೋಗಲಕ್ಷಣ ವರದಿ", "లక్షణాల నివేదిక", "அறிகுறி அறிக்கை"],
  has: ["Problems", "तकलीफ़ें", "ತೊಂದರೆಗಳು", "సమస్యలు", "பிரச்சனைகள்"],
  not: ["Said not present", "ये नहीं हैं", "ಇವು ಇಲ್ಲ", "ఇవి లేవు", "இவை இல்லை"],
  since: ["For how long", "कब से", "ಎಷ್ಟು ದಿನಗಳಿಂದ", "ఎంత కాలంగా", "எவ்வளவு காலமாக"],
  severity: ["How bad", "कितना गंभीर", "ತೀವ್ರತೆ", "తీవ్రత", "தீவிரம்"],
  words: ["In the patient's own words", "मरीज़ के अपने शब्दों में", "ರೋಗಿಯ ಮಾತುಗಳಲ್ಲಿ", "రోగి మాటల్లో", "நோயாளியின் வார்த்தைகளில்"],
  none: ["Not stated", "नहीं बताया", "ತಿಳಿಸಿಲ್ಲ", "చెప్పలేదు", "கூறப்படவில்லை"],
  unknown: ["No listed symptom recognised. Please read the patient's words.", "कोई सूचीबद्ध लक्षण पहचाना नहीं गया। मरीज़ के शब्द पढ़ें।", "ಪಟ್ಟಿಯಲ್ಲಿರುವ ಲಕ್ಷಣ ಗುರುತಾಗಿಲ್ಲ. ರೋಗಿಯ ಮಾತುಗಳನ್ನು ಓದಿ.", "జాబితాలోని లక్షణం గుర్తించలేదు. రోగి మాటలు చదవండి.", "பட்டியலில் உள்ள அறிகுறி கண்டறியப்படவில்லை. நோயாளியின் வார்த்தைகளைப் படிக்கவும்."],
};
/** True when a warning phrase is said as present, so "no chest pain" does not raise the alarm. */
export const urgentIn = (text: string, flags: string[]) => text.toLowerCase().split(BREAKS).some((clause) =>
  flags.some((f) => clause.includes(f) && !NEGATION.test(clause.replace(f, " "))));
export const detectLang = (text: string, fallback: string) => /[\u0900-\u097F]/.test(text) ? "hi" : /[\u0C80-\u0CFF]/.test(text) ? "kn" : /[\u0C00-\u0C7F]/.test(text) ? "te" : /[\u0B80-\u0BFF]/.test(text) ? "ta" : /[a-z]{3}/i.test(text) ? "en" : fallback;
export const label = (key: keyof typeof LABELS, lang: string) => LABELS[key][at(lang)];
export const symptomName = (id: string, lang: string) => S.find((x) => x[0] === id)?.[1][at(lang)] || id;

/** The report in one language, as lines of text. Built from fixed translations, so it is the same every time. */
export function reportLines(x: Intake, lang: string): [string, string][] {
  const names = (ids: string[]) => ids.map((id) => symptomName(id, lang)).join(", ");
  const unit = UNITS.find((u) => u[0] === x.unit);
  const lines: [string, string][] = [[label("has", lang), names(x.symptoms) || label("unknown", lang)]];
  if (x.denied.length) lines.push([label("not", lang), names(x.denied)]);
  lines.push([label("since", lang), x.amount && unit ? `${x.amount} ${unit[1][at(lang)]}` : label("none", lang)]);
  lines.push([label("severity", lang), SEVERITY.find((s) => s[0] === x.severity)?.[1][at(lang)] || label("none", lang)]);
  const own = `“${x.words.filter(Boolean).join(" / ")}” (${LANGUAGE_NAMES[x.lang] || x.lang})`;
  lines.push([label("words", lang), lang === "en" && x.device ? `${own}\nAutomatic device translation, please check: ${x.device}` : own]);
  return lines;
}
export const reportText = (x: Intake, lang: string) => `${label("title", lang)}\n` + reportLines(x, lang).map(([k, v]) => `${k}: ${v}`).join(".\n");

/** Uses the browser's own on-device translator where it exists (recent desktop Chrome). Returns null otherwise. */
export async function deviceTranslate(text: string, from: string, to: string): Promise<string | null> {
  const api = (globalThis as any).Translator;
  if (!api || from === to || !text.trim()) return null;
  try {
    const limit = new Promise<null>((resolve) => setTimeout(() => resolve(null), 8000));
    const work = (async () => (await api.create({ sourceLanguage: from, targetLanguage: to })).translate(text))();
    return await Promise.race([work, limit]);
  } catch { return null; }
}

const KEY = ["Key points only", "केवल मुख्य बातें", "ಮುಖ್ಯ ಅಂಶಗಳು ಮಾತ್ರ", "ముఖ్యాంశాలు మాత్రమే", "முக்கிய குறிப்புகள் மட்டும்"];
const HEARD_NOT = ["Warning: a \"no\" or \"not\" was heard. Please confirm.", "चेतावनी: \"नहीं\" सुना गया। कृपया पुष्टि करें।", "ಎಚ್ಚರಿಕೆ: \"ಇಲ್ಲ\" ಎಂದು ಕೇಳಿಸಿತು. ದಯವಿಟ್ಟು ಖಚಿತಪಡಿಸಿ.", "హెచ్చరిక: \"లేదు\" అని వినిపించింది. దయచేసి నిర్ధారించండి.", "எச்சரிக்கை: \"இல்லை\" என்று கேட்டது. உறுதிப்படுத்தவும்."];
/** When a full translation is impossible offline, pass on only what was recognised, clearly labelled. */
export function keyPoints(text: string, from: string, to: string): string | null {
  const x = analyse(text, from);
  if (!x.symptoms.length && !x.denied.length) return null;
  const body = reportLines(x, to).slice(0, -1).filter(([, v]) => v !== label("none", to) && v !== label("unknown", to)).map(([k, v]) => `${k}: ${v}`).join(". ");
  return `${KEY[at(to)]}. ${body}.${NEGATION.test(text.toLowerCase()) ? " " + HEARD_NOT[at(to)] : ""}`;
}
