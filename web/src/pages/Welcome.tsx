// The first screen (voice or buttons), the floating voice helper, and "Who am I helping today?".
import { useEffect, useState } from "react";
import { LuHand, LuHash, LuMic, LuX } from "react-icons/lu";
import { Buddy } from "../buddy";
import { api, go, type Profile } from "../lib";
import { LANGS } from "../health";
import { Sheet, useApp, useVoice } from "../ui";
import { ask, cancelFlow, command, flow, hideNumbers, languageNamed, say, say1, startVoice, stopVoice, targets, wantsButtons, wantsVoice } from "../voice";

const NAMES: Record<string, string> = { en: "English", hi: "हिन्दी", kn: "ಕನ್ನಡ", te: "తెలుగు", ta: "தமிழ்" };

export function Welcome({ onDone }: { onDone: () => void }) {
  const { lang, setLang } = useApp();
  const voice = useVoice();
  const [started, setStarted] = useState(false);
  const useVoiceMode = () => { cancelFlow(); startVoice(); onDone(); };
  const useButtons = () => { cancelFlow(); stopVoice(); onDone(); };
  const question = (language: string) => flow(async () => {
    let current = language;
    for (let i = 0; i < 4; i++) {
      const answer = await ask(say1("welcome", current), current, 1);
      if (wantsButtons.test(answer)) return useButtons();
      if (wantsVoice.test(answer)) { startVoice(); onDone(); return; }
      const named = languageNamed(answer);
      if (named) { current = named; setLang(named); }
    }
  });
  // Browsers only allow sound after one touch or key press, so that is all we ask for.
  const begin = () => { if (!started) { setStarted(true); question(lang); } };
  useEffect(() => {
    window.addEventListener("keydown", begin);
    return () => window.removeEventListener("keydown", begin);
  });
  return (
    <div role="dialog" aria-label="Welcome" className="fixed inset-0 z-[60] overflow-y-auto bg-ink text-white" onClick={begin}>
      <div className="min-h-full max-w-md mx-auto flex flex-col items-center justify-center gap-4 p-6 text-center">
        <Buddy size={150} mood={voice.status === "idle" ? "idle" : voice.status} />
        <h1>Namaskara. I am Pulse.</h1>
        {!started ? <button className="btn !bg-marigold !text-ink w-full !min-h-16 !text-xl">Tap anywhere to hear me</button>
          : <>
            <p className="text-lg" aria-live="polite">{voice.said || say1("welcome", lang)}</p>
            {voice.status === "listening" && <p className="text-marigold font-semibold">Listening… {voice.heard}</p>}
          </>}
        <div className="grid grid-cols-2 gap-2 w-full">
          <button className="btn !bg-marigold !text-ink !min-h-16" onClick={(e) => { e.stopPropagation(); useVoiceMode(); }}><LuMic />Use my voice</button>
          <button className="btn !bg-white !text-ink !min-h-16" onClick={(e) => { e.stopPropagation(); useButtons(); }}><LuHand />Use buttons</button>
        </div>
        <div className="flex flex-wrap justify-center gap-2">{LANGS.map((l) => <button key={l} className={`chip !text-ink ${lang === l ? "!bg-marigold font-bold" : "!bg-white"}`} aria-pressed={lang === l} onClick={(e) => { e.stopPropagation(); setLang(l); setStarted(true); question(l); }}>{NAMES[l]}</button>)}</div>
        {voice.problem && <p className="text-marigold">{voice.problem}</p>}
        <p className="text-sm opacity-80">Medical emergency? <a className="underline" href="tel:108" onClick={(e) => e.stopPropagation()}>Call 108</a></p>
      </div>
    </div>
  );
}

function Numbers() {
  const [, tick] = useState(0);
  useEffect(() => { const timer = setInterval(() => tick((n) => n + 1), 300); return () => clearInterval(timer); }, []);
  return <>{targets().map((el, i) => { const r = el.getBoundingClientRect(); return r.bottom > 0 && r.top < innerHeight
    ? <span key={i} className="voice-number" style={{ top: Math.max(0, r.top - 8), left: Math.max(0, r.left - 8) }}>{i + 1}</span> : null; })}</>;
}

export function VoiceBar() {
  const v = useVoice();
  const [typed, setTyped] = useState("");
  if (!v.on) return null;
  return <>
    {v.numbers && <Numbers />}
    <div data-voice-ui className="no-print fixed z-[55] bottom-[calc(5.5rem+env(safe-area-inset-bottom))] md:bottom-4 inset-x-2 md:left-auto md:right-4 md:w-96 rounded-2xl bg-ink text-white p-2.5 shadow-xl">
      <div className="flex items-center gap-2">
        <Buddy size={54} mood={v.status === "idle" ? "idle" : v.status} />
        <div className="flex-1 min-w-0 text-sm" aria-live="polite">
          <p className="font-semibold text-marigold">{v.status === "listening" ? "Listening" : v.status === "speaking" ? "Speaking" : "Voice mode"}</p>
          <p className="line-clamp-2">{v.problem || (v.status === "listening" ? v.heard || "Say help, numbers, or the name of a button" : v.said)}</p>
        </div>
        <button className="p-2" aria-label="Show numbers" onClick={() => (v.numbers ? hideNumbers() : flow(() => command("numbers")))}><LuHash size={22} /></button>
        <button className="p-2" aria-label="Turn voice off" onClick={stopVoice}><LuX size={22} /></button>
      </div>
      <details><summary className="text-xs cursor-pointer opacity-80">Type a command instead</summary>
        <form className="flex gap-2 mt-1" onSubmit={(e) => { e.preventDefault(); const text = typed; setTyped(""); flow(() => command(text)); }}><input className="field !min-h-9 text-ink" aria-label="Command" value={typed} onChange={(e) => setTyped(e.target.value)} /><button className="btn btn-sm !bg-marigold !text-ink">Go</button></form></details>
    </div>
  </>;
}

export function WhoSheet({ onClose, onPicked }: { onClose: () => void; onPicked: (p: Profile) => void }) {
  const { lang } = useApp();
  const voice = useVoice();
  const [data, setData] = useState<{ active: number; profiles: Profile[] } | null>(null);
  const pick = async (p: Profile) => { cancelFlow(); await api(`/profiles/${p.id}/activate`, { method: "POST" }); onPicked(p); onClose(); };
  useEffect(() => { api("/profiles").then((d) => {
    setData(d);
    if (!voice.on) return;
    flow(async () => {
      const list = d.profiles.map((p: Profile, i: number) => `${i + 1}, ${p.name}, ${p.relation}`).join(". ");
      const answer = (await ask(`${say1("who", lang)} ${list}`, lang)).toLowerCase();
      const n = Number(/\d+/.exec(answer)?.[0]);
      const found: Profile | undefined = d.profiles.find((p: Profile) => answer.includes(p.name.split(" ")[0].toLowerCase()) || answer.includes(p.relation.toLowerCase())) || d.profiles[n - 1]
        || (/\b(me|myself|self)\b|मैं|मेरे|ನನಗ|ನಾನು|నాకు|నేను|எனக்கு|நான்/.test(answer) ? d.profiles[0] : undefined);
      if (found) { await api(`/profiles/${found.id}/activate`, { method: "POST" }); onPicked(found); onClose(); await say(`${say1("ok", lang)} ${found.name}. ${say1("ready", lang)}`, lang); }
    });
  }).catch(() => onClose()); }, []);
  return <Sheet title={say1("who", lang)} onClose={() => { cancelFlow(); onClose(); }}>
    <div className="flex justify-center"><Buddy mood={voice.status === "idle" ? "idle" : voice.status} /></div>
    <ul className="space-y-2">{data?.profiles.map((p) => <li key={p.id}><button className="panel w-full text-left flex justify-between items-center" aria-pressed={data.active === p.id} onClick={() => pick(p)}><span><span className="block font-semibold text-lg">{p.name}</span><span className="text-muted">{p.relation}{p.age ? `, ${p.age} years` : ""}</span></span>{data.active === p.id && <span className="text-teal font-semibold">Current</span>}</button></li>)}</ul>
    <button className="btn btn-quiet w-full mt-3" onClick={() => { cancelFlow(); onClose(); go("/details/new"); }}>Add a family member</button>
  </Sheet>;
}
