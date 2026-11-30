// Speech recognition and playback using browser engines. No API key is required.
import { useEffect, useRef, useState } from "react";

const LOCALES: Record<string, string> = {
  en: "en-IN", hi: "hi-IN", kn: "kn-IN", te: "te-IN", ta: "ta-IN",
  mr: "mr-IN", ml: "ml-IN", bn: "bn-IN", gu: "gu-IN",
};
export const locale = (lang: string) => LOCALES[lang] || `${lang}-IN`;
const Recognition: any = typeof window !== "undefined"
  ? (window as any).SpeechRecognition || (window as any).webkitSpeechRecognition
  : null;
export const canListen = !!Recognition;
export const canSpeak = typeof window !== "undefined" && "speechSynthesis" in window;

const PROBLEMS: Record<string, string> = {
  "not-allowed": "Microphone access is blocked. Allow it in your browser settings, or type instead.",
  "no-speech": "No speech heard. Move closer to the microphone and try again.",
  "audio-capture": "No microphone was found.",
  network: "Voice recognition needs an internet connection. You can type instead.",
  "language-not-supported": "This device cannot recognise that language yet. You can type instead.",
};

const SCRIPT_LANGS: Array<{ code: string; range: RegExp }> = [
  { code: "hi", range: /[\u0900-\u097f]/g },
  { code: "kn", range: /[\u0c80-\u0cff]/g },
  { code: "te", range: /[\u0c00-\u0c7f]/g },
  { code: "ta", range: /[\u0b80-\u0bff]/g },
  { code: "ml", range: /[\u0d00-\u0d7f]/g },
  { code: "bn", range: /[\u0980-\u09ff]/g },
  { code: "gu", range: /[\u0a80-\u0aff]/g },
];
const ROMAN_WORDS: Record<string, string[]> = {
  hi: ["mujhe", "mujhko", "mera", "meri", "mere", "hai", "hain", "nahi", "nahin", "haan", "dard", "bukhar", "khansi", "paani", "chahiye", "kya", "kab", "kaise", "pet", "sir", "thoda", "bahut", "matlab"],
  kn: ["nange", "nanage", "nanagu", "nanna", "nivu", "neevu", "ide", "illa", "beku", "yenu", "enu", "yaake", "novu", "jwara", "kemmu", "tumba", "swalpa", "aaytu", "maadi", "heli"],
  te: ["naaku", "naku", "naaku", "nenu", "meeru", "undi", "unnayi", "ledu", "kavali", "emiti", "enti", "noppi", "jvaram", "daggu", "chala", "konchem", "cheppandi", "avunu", "kaadu", "ela"],
  ta: ["enakku", "ennaku", "naan", "neenga", "irukku", "illa", "venum", "enna", "eppadi", "vali", "kaichal", "irumal", "romba", "konjam", "sollunga", "aama", "illai", "thanni", "vayiru", "thalai"],
  ml: ["enikku", "enikk", "njan", "ningal", "undu", "illa", "venam", "entha", "vedana", "pani", "chuma", "valare", "kurachu", "parayoo"],
  mr: ["mala", "majha", "majhi", "ahe", "nahi", "ho", "dukhat", "tap", "khokla", "paani", "kasa", "kay", "krupaya"],
  bn: ["amar", "amake", "amar", "ache", "nei", "na", "betha", "jor", "kashi", "pani", "ki", "kemon"],
  gu: ["mane", "maru", "mari", "che", "nathi", "ha", "dukhavo", "taav", "khansi", "paani", "shu", "kem"],
};
const STOP_WORDS = /^(?:stop|stop now|please stop|stop listening|stop assistant|cancel voice|halt|रुको|रुकिए|बंद करो|नहीं सुनना|नಿಲ್ಲಿಸಿ|ನಿಲ್ಲಿಸಿ|ಸಾಕು|ಆಪಿಸಿ|ఆపు|ఆపండి|ఆపేయి|నిలిపివేయి|நிறுத்து|நிறுத்துங்கள்|போதும்)$/i;
const normalise = (s: string) => s.toLowerCase().normalize("NFKC").replace(/[^\p{L}\p{M}\p{N}\s]/gu, " ").replace(/\s+/g, " ").trim();

/** Best-effort detection from native script and common Romanised Indian speech.
 * Browser ASR itself is still configured to the selected locale; this detects the
 * transcript and switches the app language when the transcript gives enough evidence.
 */
export function detectLanguage(text: string, fallback = "en"): string {
  const value = text || "";
  let scriptBest = "";
  let scriptCount = 0;
  for (const item of SCRIPT_LANGS) {
    const count = (value.match(item.range) || []).length;
    if (count > scriptCount) { scriptBest = item.code; scriptCount = count; }
  }
  if (scriptCount >= 2) {
    // Devanagari is shared by Hindi and Marathi; keep an explicitly selected Marathi locale.
    if (scriptBest === "hi" && fallback === "mr") return "mr";
    return scriptBest;
  }

  const tokens = normalise(value).split(" ").filter(Boolean);
  const scores = Object.entries(ROMAN_WORDS).map(([code, words]) => ({
    code, score: tokens.reduce((sum, token) => sum + (words.includes(token) ? 1 : 0), 0),
  })).sort((a, b) => b.score - a.score);
  if (scores[0]?.score >= 2 && scores[0].score > (scores[1]?.score || 0)) return scores[0].code;
  if (scores[0]?.score === 1 && tokens.length <= 4) return scores[0].code;
  // If ASR returned a Latin transliteration while a regional locale was selected,
  // retain that locale rather than incorrectly forcing English.
  return fallback || "en";
}

function publishDetectedLanguage(text: string, fallback: string) {
  const detected = detectLanguage(text, fallback);
  if (detected !== fallback && typeof window !== "undefined") {
    window.dispatchEvent(new CustomEvent("voice-language", { detail: detected }));
  }
  return detected;
}

let monitor: any = null;
let speechGeneration = 0;
let playing = 0;
let currentFinish: ((completed: boolean, problem?: string) => void) | null = null;
let kept: SpeechSynthesisUtterance[] = []; // retain references for browsers that drop end events

/** Stop all active speech, including the barge-in listener. */
export function stopSpeaking() {
  const finish = currentFinish;
  currentFinish = null;
  finish?.(false, "interrupted");
  speechGeneration++;
  try { monitor?.abort(); } catch { /* already stopped */ }
  monitor = null;
  playing = 0;
  if (canSpeak) speechSynthesis.cancel();
}
export const isSpeaking = () => playing > 0 && !!canSpeak && speechSynthesis.speaking;

// Prefer Indian English/regional voices, then known Indian voice names and natural/neural voices.
const PREFERRED = [
  /natural|neural|online|premium/i,
  /Pallavi|Shruti|Sapna|Sobhana|Valluvar|Vani|Veena/i,
  /Neerja|Heera|Aditi|Raveena|Swara|Kalpana|Isha|Sangeeta|Lekha/i,
  /female|woman/i,
  /india|google|microsoft/i,
];
export function voicesFor(lang: string) {
  if (!canSpeak) return [];
  const all = speechSynthesis.getVoices();
  const same = all.filter((v) => v.lang.toLowerCase().startsWith(lang.toLowerCase()));
  const indian = same.filter((v) => v.lang.replace("_", "-").toLowerCase() === locale(lang).toLowerCase());
  const score = (v: SpeechSynthesisVoice) => PREFERRED.reduce((sum, pattern, index) => sum + (pattern.test(`${v.name} ${v.lang}`) ? 64 >> index : 0), 0);
  return [...(indian.length ? indian : same)].sort((a, b) => score(b) - score(a));
}
export const voiceSetting = {
  get: (lang: string) => { try { return localStorage.getItem(`voice-${lang}`) || ""; } catch { return ""; } },
  set: (lang: string, name: string) => { try { localStorage.setItem(`voice-${lang}`, name); } catch { /* storage may be disabled */ } },
};

/** Listen only for an exact interruption command while the assistant is speaking.
 * This is best-effort because browser speech recognition support varies by device.
 */
function startStopMonitor(lang: string) {
  if (!Recognition || monitor) return;
  try {
    const r = new Recognition();
    monitor = r;
    r.lang = locale(lang);
    r.continuous = true;
    r.interimResults = true;
    r.onresult = (event: any) => {
      for (let i = event.resultIndex; i < event.results.length; i++) {
        const heard = normalise(event.results[i][0]?.transcript || "");
        if (STOP_WORDS.test(heard)) {
          try { r.abort(); } catch { /* ignored */ }
          if (monitor === r) monitor = null;
          window.dispatchEvent(new CustomEvent("voice-stop", { detail: { source: "speech-interrupt" } }));
          return;
        }
      }
    };
    r.onerror = () => { if (monitor === r) monitor = null; };
    r.onend = () => { if (monitor === r) monitor = null; };
    r.start();
  } catch { monitor = null; }
}

/** Reads text aloud sentence by sentence and allows a spoken stop command to barge in. */
export function speak(text: string, lang: string, done?: (completed: boolean, problem?: string) => void): boolean {
  if (!canSpeak || !text.trim()) return false;
  stopSpeaking();
  const mine = speechGeneration;
  const all = speechSynthesis.getVoices();
  const saved = all.find((v) => v.name === voiceSetting.get(lang) && v.lang.toLowerCase().startsWith(lang));
  const voice = saved || voicesFor(lang)[0] || all.find((v) => v.lang.toLowerCase().startsWith(lang));
  if (all.length && !voice && lang !== "en") return false;
  const parts = text.match(/[^.!?।\n]+[.!?।]?/g)?.map((part) => part.trim()).filter(Boolean) || [text];
  let finished = false;
  const end = (ok: boolean, problem?: string) => {
    if (finished || mine !== speechGeneration) return;
    finished = true;
    playing = 0;
    currentFinish = null;
    try { monitor?.abort(); } catch { /* ignored */ }
    monitor = null;
    done?.(ok, problem);
  };
  currentFinish = end;
  kept = parts.map((part, index) => {
    const utterance = new SpeechSynthesisUtterance(part);
    utterance.lang = locale(lang);
    if (voice) utterance.voice = voice;
    utterance.rate = 0.88;
    utterance.pitch = 1.02;
    if (index === parts.length - 1) utterance.onend = () => end(true);
    utterance.onerror = (event) => end(false, event.error);
    return utterance;
  });
  playing = 1;
  kept.forEach((utterance) => speechSynthesis.speak(utterance));
  startStopMonitor(lang);
  return true;
}

/** True while a screen's own microphone button is in use, so voice mode waits. */
export const manualMic: { active: number; stop: () => void } = { active: 0, stop: () => {} };

export function useListen() {
  const [listening, setListening] = useState(false);
  const [interim, setInterim] = useState("");
  const [error, setError] = useState("");
  const active = useRef<any>(null);

  const stop = () => active.current?.stop();
  useEffect(() => () => {
    const current = active.current;
    active.current = null;
    if (current) { current.abort(); manualMic.active = 0; manualMic.stop = () => {}; stopSpeaking(); }
  }, []);

  const start = (lang: string, onResult: (text: string, confidence: number) => void) => {
    if (!Recognition) { setError("This browser has no voice input. Use Chrome or Edge, or type instead."); return; }
    active.current?.abort();
    window.dispatchEvent(new Event("manual-mic"));
    manualMic.active = Date.now();
    stopSpeaking();
    const recognition = new Recognition();
    active.current = recognition;
    recognition.lang = locale(lang);
    recognition.interimResults = true;
    recognition.continuous = !/Android/i.test(navigator.userAgent);
    let finalText = "", scores: number[] = [], silence: any, externallyStopped = false;
    manualMic.stop = () => { externallyStopped = true; try { recognition.abort(); } catch { /* already stopped */ } };
    recognition.onresult = (event: any) => {
      let partial = "";
      for (let i = event.resultIndex; i < event.results.length; i++) {
        const best = event.results[i][0];
        if (event.results[i].isFinal) { finalText += best.transcript + " "; if (best.confidence) scores.push(best.confidence); }
        else partial += best.transcript;
      }
      setInterim((finalText + partial).trim());
      clearTimeout(silence);
      silence = setTimeout(() => recognition.stop(), 2200);
    };
    recognition.onerror = (event: any) => {
      if (event.error !== "aborted") setError(PROBLEMS[event.error] || "Voice input stopped. Try again.");
    };
    recognition.onend = () => {
      clearTimeout(silence);
      manualMic.active = 0;
      if (!active.current) return;
      if (active.current === recognition) { setListening(false); setInterim(""); }
      manualMic.stop = () => {};
      if (finalText.trim() && !externallyStopped) {
        const heard = normalise(finalText);
        if (STOP_WORDS.test(heard)) {
          window.dispatchEvent(new CustomEvent("voice-stop", { detail: { source: "manual-microphone" } }));
          return;
        }
        publishDetectedLanguage(finalText.trim(), lang);
        onResult(finalText.trim(), scores.length ? scores.reduce((a, b) => a + b) / scores.length : 1);
      }
    };
    setError(""); setInterim(""); setListening(true);
    try { recognition.start(); } catch { setListening(false); setError("The microphone is busy. Try again."); }
  };
  return { listening, interim, error, start, stop };
}
