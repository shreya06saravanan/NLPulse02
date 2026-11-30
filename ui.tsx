import { createContext, useContext, useEffect, useState, type ReactNode } from "react";
import { LuCheck, LuMic, LuSquare, LuStar, LuVolume2, LuX } from "react-icons/lu";
import { api, newKey, type User } from "./lib";
import { translator } from "./i18n";
import { Celebrate } from "./buddy";
import { canListen, speak, useListen } from "./speech";
import { useSyncExternalStore } from "react";
import { voiceStore } from "./voice";

export const App = createContext<{ user: User | null; lang: string; setLang: (l: string) => void; setSession: (u: User | null, token?: string) => void; openVoice: () => void; llm: string; profile: string; setProfile: (n: string) => void }>(null as any);
export const useApp = () => useContext(App);
export const useVoice = () => useSyncExternalStore(voiceStore.subscribe, voiceStore.get);
export const useT = () => translator(useApp().lang);

export const Note = ({ children, tone = "info" }: { children: ReactNode; tone?: "info" | "warn" | "bad" | "good" }) => (
  <div role={tone === "bad" ? "alert" : "status"} className={`rounded-xl px-4 py-3 text-[.97rem] ${{ info: "bg-teal-soft", warn: "bg-marigold-soft", bad: "bg-alert-soft text-alert", good: "bg-teal text-white" }[tone]}`}>{children}</div>
);
export const Empty = ({ title, children }: { title: string; children?: ReactNode }) => (
  <div className="panel text-center py-8"><h3>{title}</h3><div className="text-muted mt-1">{children}</div></div>
);
export const Loading = ({ error, retry }: { error?: string; retry?: () => void }) =>
  error ? <Note tone="bad">{error} {retry && <button className="underline font-semibold" onClick={retry}>Try again</button>}</Note>
    : <p className="text-muted py-6" role="status">Loading…</p>;

export const Field = ({ label, children, hint }: { label: string; children: ReactNode; hint?: string }) => (
  <label className="block"><span className="block font-semibold mb-1">{label}</span>{children}{hint && <span className="block text-sm text-muted mt-1">{hint}</span>}</label>
);

export const Wave = ({ on }: { on: boolean }) => <span className={`wave inline-flex items-center h-9 ${on ? "on" : ""}`} aria-hidden><i /><i /><i /><i /><i /><i /><i /></span>;

/** A microphone button that appends dictated text to any input. */
export function Dictate({ lang, onText, label = "Dictate" }: { lang: string; onText: (t: string) => void; label?: string }) {
  const voice = useListen();
  if (!canListen) return null;
  return (
    <div className="mt-1">
      <button type="button" className="inline-flex items-center gap-1.5 min-h-10 font-semibold text-teal" aria-pressed={voice.listening}
        onClick={() => (voice.listening ? voice.stop() : voice.start(lang, (t) => onText(t)))}>
        {voice.listening ? <><LuSquare /> Stop</> : <><LuMic /> {label}</>}
      </button>
      {voice.interim && <p className="text-muted text-sm">{voice.interim}</p>}
      {voice.error && <p className="text-alert text-sm">{voice.error}</p>}
    </div>
  );
}

export function SpeakButton({ text, lang }: { text: string; lang: string }) {
  const t = useT();
  const [message, setMessage] = useState("");
  return <>
    <button type="button" className="inline-flex items-center gap-1.5 min-h-10 font-semibold text-teal"
      onClick={() => setMessage(speak(text, lang) ? "" : "This device has no voice for that language.")}><LuVolume2 /> {t("Listen")}</button>
    {message && <span className="text-sm text-alert">{message}</span>}
  </>;
}

export function Stars({ value, onChange }: { value: number; onChange: (n: number) => void }) {
  return <div className="flex" role="radiogroup" aria-label="Rating">
    {[1, 2, 3, 4, 5].map((n) => <button key={n} type="button" role="radio" aria-checked={value === n} aria-label={`${n} of 5 stars`} className="p-2" onClick={() => onChange(n)}>
      <LuStar size={28} className={n <= value ? "fill-marigold text-marigold" : "text-muted"} /></button>)}
  </div>;
}

export function Feedback({ module }: { module: "emergency" | "consultation" | "guidance" | "translation" }) {
  const t = useT();
  const [stars, setStars] = useState(0);
  const [comment, setComment] = useState("");
  const [state, setState] = useState("");
  if (state === "sent") return <Note>Thank you. Your feedback was saved.</Note>;
  return (
    <details className="panel no-print">
      <summary className="font-semibold cursor-pointer min-h-8">{t("Rate your experience")}</summary>
      <Stars value={stars} onChange={setStars} />
      <textarea className="field my-2" rows={2} maxLength={500} placeholder="What worked, or what should change? (optional)" value={comment} onChange={(e) => setComment(e.target.value)} />
      <button className="btn btn-sm" disabled={!stars} onClick={() => api("/feedback", { body: { module, stars, comment } }).then(() => setState("sent")).catch((e) => setState(e.message))}>Send feedback</button>
      {state && <p className="text-alert mt-2">{state}</p>}
    </details>
  );
}

export function Sheet({ title, onClose, children }: { title: string; onClose: () => void; children: ReactNode }) {
  useEffect(() => {
    const key = (e: KeyboardEvent) => e.key === "Escape" && onClose();
    window.addEventListener("keydown", key);
    document.body.style.overflow = "hidden";
    return () => { window.removeEventListener("keydown", key); document.body.style.overflow = ""; };
  }, []);
  return (
    <div className="fixed inset-0 z-50 flex items-end md:items-center justify-center bg-ink/60" onClick={onClose}>
      <div role="dialog" aria-modal="true" aria-label={title} onClick={(e) => e.stopPropagation()}
        className="bg-mist w-full md:max-w-lg max-h-[92dvh] overflow-y-auto rounded-t-3xl md:rounded-3xl p-5 pb-[calc(1.25rem+env(safe-area-inset-bottom))]">
        <div className="flex items-start justify-between gap-3 mb-3"><h2>{title}</h2>
          <button autoFocus aria-label="Close" className="p-2 -m-2" onClick={onClose}><LuX size={24} /></button></div>
        {children}
      </div>
    </div>
  );
}

export function Confirm({ title, yes, onYes, onClose }: { title: string; yes: string; onYes: () => void; onClose: () => void }) {
  return <Sheet title={title} onClose={onClose}><div className="grid grid-cols-2 gap-2"><button className="btn btn-quiet" onClick={onClose}>No, go back</button><button className="btn btn-alert" onClick={() => { onClose(); onYes(); }}>{yes}</button></div></Sheet>;
}

/** Sandbox checkout. No real money moves and the typed value is not stored. */
export function PaySheet({ appointmentId, purpose, amount, onClose, onPaid }: { appointmentId: number; purpose: "consultation" | "report"; amount: number; onClose: () => void; onPaid: () => void }) {
  const [method, setMethod] = useState<"upi" | "card">("upi");
  const [account, setAccount] = useState("");
  const [key, setKey] = useState(newKey);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState("");
  const [receipt, setReceipt] = useState<any>(null);
  const tests = method === "upi" ? ["success@sandbox", "fail@sandbox"] : ["4111 1111 1111 1111", "4000 0000 0000 0002"];
  const pay = async () => {
    setBusy(true); setError("");
    try {
      const result = await api("/payments", { body: { appointment_id: appointmentId, purpose, method, account, idempotency_key: key } });
      if (result.status === "success") setReceipt(result);
      else { setError(`${result.failure_reason} No money was taken.`); setKey(newKey()); }
    } catch (e: any) { setError(e.status === 0 ? `${e.message} Retrying will not charge you twice.` : e.message); }
    setBusy(false);
  };
  return (
    <Sheet title={receipt ? "Payment received" : `Pay ₹${amount}`} onClose={receipt ? onPaid : onClose}>
      {receipt ? <div className="space-y-4">
        <Celebrate />
        <div className="panel flex gap-3 items-center"><span className="bg-teal text-white rounded-full p-2"><LuCheck size={22} /></span>
          <div><p className="font-semibold">₹{receipt.amount} paid</p><p className="text-muted text-sm">Reference {receipt.reference}</p></div></div>
        <button className="btn w-full" onClick={onPaid}>Done</button>
      </div> : <div className="space-y-3">
        <Note tone="warn">Sandbox payment for testing. No real money moves.</Note>
        <div className="flex gap-2">{(["upi", "card"] as const).map((m) => <button key={m} className="chip" aria-pressed={method === m} onClick={() => { setMethod(m); setAccount(""); }}>{m === "upi" ? "UPI" : "Card"}</button>)}</div>
        <Field label={method === "upi" ? "UPI ID" : "Card number"}><input className="field" inputMode={method === "card" ? "numeric" : "email"} value={account} onChange={(e) => setAccount(e.target.value)} /></Field>
        <div className="flex flex-wrap gap-2">{tests.map((v, i) => <button key={v} className="chip" onClick={() => setAccount(v)}>{i ? "Test a failure" : "Use test success"}</button>)}</div>
        {error && <Note tone="bad">{error}</Note>}
        <button className="btn w-full" disabled={busy || account.length < 3} onClick={pay}>{busy ? "Processing…" : `Pay ₹${amount}`}</button>
      </div>}
    </Sheet>
  );
}
