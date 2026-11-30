// Speech recognition and playback using the browser's built-in engines. No API key is needed.
import { useEffect, useRef, useState } from "react";

export const locale = (lang: string) => `${lang}-IN`;
const Recognition: any = typeof window !== "undefined" ? (window as any).SpeechRecognition || (window as any).webkitSpeechRecognition : null;
export const canListen = !!Recognition;
export const canSpeak = typeof window !== "undefined" && "speechSynthesis" in window;

const PROBLEMS: Record<string, string> = {
  "not-allowed": "Microphone access is blocked. Allow it in your browser settings, or type instead.",
  "no-speech": "No speech heard. Move closer to the microphone and try again.",
  "audio-capture": "No microphone was found.",
  network: "Voice recognition needs an internet connection. You can type instead.",
  "language-not-supported": "This device cannot recognise that language yet. You can type instead.",
};

export function stopSpeaking() { if (canSpeak) speechSynthesis.cancel(); }

// Indian voice names offered by common browsers and phones, South Indian ones first.
const PREFERRED = [/Pallavi|Shruti|Sapna|Sobhana|Valluvar|Vani/i, /Neerja|Veena|Heera|Aditi|Raveena|Swara|Kalpana|Isha|Sangeeta/i, /natural|online/i, /female/i, /india|google/i];
export function voicesFor(lang: string) {
  if (!canSpeak) return [];
  const same = speechSynthesis.getVoices().filter((v) => v.lang.toLowerCase().startsWith(lang));
  const indian = same.filter((v) => v.lang.replace("_", "-").toLowerCase() === `${lang}-in`);
  const score = (v: SpeechSynthesisVoice) => PREFERRED.reduce((s, r, i) => s + (r.test(v.name) ? 16 >> i : 0), 0);
  return [...(indian.length ? indian : same)].sort((a, b) => score(b) - score(a));
}
export const voiceSetting = {
  get: (lang: string) => { try { return localStorage.getItem(`voice-${lang}`) || ""; } catch { return ""; } },
  set: (lang: string, name: string) => { try { localStorage.setItem(`voice-${lang}`, name); } catch { /* ignore */ } },
};
let playing = 0;
export const isSpeaking = () => playing > 0 && speechSynthesis.speaking;
let kept: SpeechSynthesisUtterance[] = []; // some browsers drop the end event unless a reference is held

/** Reads text aloud sentence by sentence in a gentle voice (long single utterances get cut off in some browsers). */
export function speak(text: string, lang: string, done?: (completed: boolean, problem?: string) => void): boolean {
  if (!canSpeak || !text.trim()) return false;
  const all = speechSynthesis.getVoices();
  const voice = all.find((v) => v.name === voiceSetting.get(lang)) || voicesFor(lang)[0];
  if (all.length && !voice && lang !== "en") return false;
  speechSynthesis.cancel();
  const parts = text.match(/[^.!?।\n]+[.!?।]?/g)?.map((p) => p.trim()).filter(Boolean) || [text];
  playing++;
  let finished = false;
  const end = (ok: boolean, problem?: string) => { if (finished) return; finished = true; playing--; done?.(ok, problem); };
  kept = parts.map((part, index) => {
    const utterance = new SpeechSynthesisUtterance(part);
    utterance.lang = locale(lang);
    if (voice) utterance.voice = voice;
    utterance.rate = 0.9;
    utterance.pitch = 1.08;
    if (index === parts.length - 1) utterance.onend = () => end(true);
    utterance.onerror = (event) => end(false, event.error);
    return utterance;
  });
  kept.forEach((u) => speechSynthesis.speak(u));
  return true;
}

/** True while a screen's own microphone button is in use, so voice mode waits. */
export const manualMic = { active: 0 };

export function useListen() {
  const [listening, setListening] = useState(false);
  const [interim, setInterim] = useState("");
  const [error, setError] = useState("");
  const active = useRef<any>(null);

  const stop = () => active.current?.stop();
  useEffect(() => () => { const current = active.current; active.current = null; if (current) { current.abort(); manualMic.active = 0; stopSpeaking(); } }, []);

  const start = (lang: string, onResult: (text: string, confidence: number) => void) => {
    if (!Recognition) { setError("This browser has no voice input. Use Chrome or Edge, or type instead."); return; }
    active.current?.abort();
    window.dispatchEvent(new Event("manual-mic")); // voice mode releases the microphone
    manualMic.active = Date.now();
    stopSpeaking(); // speaking over the app interrupts playback
    const recognition = new Recognition();
    active.current = recognition;
    recognition.lang = locale(lang);
    recognition.interimResults = true;
    // Android Chrome repeats words in continuous mode, so it listens for one phrase at a time there.
    recognition.continuous = !/Android/i.test(navigator.userAgent);
    let finalText = "", scores: number[] = [], silence: any;
    recognition.onresult = (event: any) => {
      let partial = "";
      for (let i = event.resultIndex; i < event.results.length; i++) {
        const best = event.results[i][0];
        if (event.results[i].isFinal) { finalText += best.transcript + " "; if (best.confidence) scores.push(best.confidence); }
        else partial += best.transcript;
      }
      setInterim((finalText + partial).trim());
      clearTimeout(silence);
      silence = setTimeout(() => recognition.stop(), 2200); // allow natural pauses before ending
    };
    recognition.onerror = (event: any) => { if (event.error !== "aborted") setError(PROBLEMS[event.error] || "Voice input stopped. Try again."); };
    recognition.onend = () => {
      clearTimeout(silence);
      manualMic.active = 0;
      if (!active.current) return; // the screen was closed
      if (active.current === recognition) { setListening(false); setInterim(""); }
      // If someone else interrupted, keep what was already heard.
      if (finalText.trim()) onResult(finalText.trim(), scores.length ? scores.reduce((a, b) => a + b) / scores.length : 1);
    };
    setError(""); setInterim(""); setListening(true);
    try { recognition.start(); } catch { setListening(false); setError("The microphone is busy. Try again."); }
  };
  return { listening, interim, error, start, stop };
}
