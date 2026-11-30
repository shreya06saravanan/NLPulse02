// Sign in, registration, terms, and the signed-in person's settings.
import { useEffect, useState } from "react";
import { BLANK_DETAILS, DetailFields } from "../clinical";
import { Buddy } from "../buddy";
import { ask, cancelFlow, flow, say, say1, yesNo } from "../voice";
import { numberIn } from "../health";
import { speak, voiceSetting, voicesFor } from "../speech";
import { LuMic, LuSiren, LuStethoscope, LuUserRound } from "react-icons/lu";
import { api, go, LANGUAGES, SPECIALTIES, store } from "../lib";
import { Field, Note, Sheet, useApp, useT, useVoice } from "../ui";

const savedVoices = (): { name: string; key: string }[] => { try { return JSON.parse(store.get("voice-accounts") || "[]"); } catch { return []; } };

function Terms({ onClose }: { onClose: () => void }) {
  return <Sheet title="Terms and privacy" onClose={onClose}><div className="panel space-y-3">
    <p>NLPulse is a prototype. It is not a medical device, and sample doctors and hospitals are fictional.</p>
    <p>AI features give general information and translation. They do not diagnose or prescribe, and they can be wrong. Only a registered doctor may diagnose and prescribe.</p>
    <p>We store your account, family profiles, health details, bookings, symptom reports, doctor reports and saved voice exchanges to provide the service. Health text is encrypted in the database. A doctor sees a person's details only after a booking is made for that person and you agree.</p>
    <p>Voice recognition is done by your browser, which may send audio to its provider. If an AI key is configured, text you ask to translate or discuss is sent to that AI provider.</p>
    <p>Doctors must verify patient identity, obtain consent, check allergies and interactions, and approve every report themselves.</p>
    <p>In an emergency call 108 or 112. Do not rely on this app alone.</p></div></Sheet>;
}

export function Auth() {
  const { setSession, lang } = useApp();
  const t = useT();
  const [mode, setMode] = useState<"in" | "up">("in");
  const [role, setRole] = useState("patient");
  const [f, setF] = useState({ name: "", email: "", password: "", birth_year: "", specialty: "General Medicine", registration_no: "", accept_terms: false });
  const [error, setError] = useState("");
  const [busy, setBusy] = useState(false);
  const [terms, setTerms] = useState(false);
  const [details, setDetails] = useState(BLANK_DETAILS);
  const voice = useVoice();
  const talk = () => flow(async () => {
    const choice = (await ask(say1("signin", lang), lang)).toLowerCase();
    if (/doctor|डॉक्टर|ವೈದ್ಯ|డాక్టర్|மருத்துவ/.test(choice)) return enter("/auth/demo/doctor");
    if (/demo|डेमो|ಡೆಮೊ|డెమో|டெமோ/.test(choice)) return enter("/auth/demo/patient");
    if (/my account|continue|मेरा|ನನ್ನ|నా ఖాతా|என்/.test(choice)) {
      const said = (await ask(say1("name", lang), lang)).toLowerCase();
      const found = savedVoices().find((v) => said.includes(v.name.toLowerCase()));
      return found ? enter("/auth/resume", { key: found.key }) : say(say1("sorry", lang));
    }
    if (!/new|register|नया|ಹೊಸ|కొత్త|புதிய/.test(choice)) return;
    const name = (await ask(say1("name", lang), lang)).replace(/^(my name is|i am)\s+/i, "").replace(/[.।]$/, "");
    const age = numberIn(await ask(say1("age", lang), lang));
    if (!name || !age || age > 120) return say(say1("sorry", lang));
    const g = (await ask(say1("gender", lang), lang)).toLowerCase();
    const body: any = { name, language: lang, birth_year: new Date().getFullYear() - age,
      gender: /female|woman|महिला|ಮಹಿಳೆ|ಹೆಣ್ಣು|స్త్రీ|మహిళ|பெண்/.test(g) ? "Female" : /male|man|पुरुष|ಪುರುಷ|ಗಂಡು|పురుష|ஆண்/.test(g) ? "Male" : "Other" };
    for (const key of ["conditions", "disabilities", "medications", "allergies"]) {
      const answer = await ask(say1(key, lang), lang);
      body[key] = yesNo(answer) === false && answer.split(" ").length < 4 ? "" : answer;
    }
    await say(`${say1("youSaid", lang)}: ${[name, age, body.conditions, body.disabilities, body.medications, body.allergies].filter(Boolean).join(", ")}`, lang);
    if (yesNo(await ask(say1("consent", lang), lang)) !== true) return say(say1("ok", lang));
    await enter("/auth/voice-register", { ...body, consent: true });
  });
  useEffect(() => {
    if (!voice.on) return;
    const timer = setTimeout(talk, 900);
    return () => { clearTimeout(timer); cancelFlow(); };
  }, [voice.on]);
  const enter = async (path: string, body?: unknown) => {
    setBusy(true); setError("");
    try { const r = await api(path, { method: "POST", body });
      // A voice account has no password; this device keeps its key.
      if (r.device_key) store.set("voice-accounts", JSON.stringify([...savedVoices(), { name: r.user.name, key: r.device_key }]));
      setSession(r.user, r.token); go("/"); }
    catch (e: any) { setError(e.message); }
    setBusy(false);
  };
  const input = (k: "name" | "email" | "password" | "birth_year" | "registration_no", label: string, props: any = {}) =>
    <Field label={label}><input className="field" required value={f[k]} onChange={(e) => setF({ ...f, [k]: e.target.value })} {...props} /></Field>;
  return (
    <div className="grid grid-cols-1 gap-4 md:grid-cols-2 md:gap-8 md:pt-6 items-start">
      <div className="space-y-4">
        <section className="rounded-3xl bg-ink text-white p-6 md:p-10">
          <Buddy mood={voice.status === "idle" ? "idle" : voice.status} />
          <h1 className="md:!text-5xl max-w-[16ch] mt-2">Healthcare that speaks your language</h1>
          <p className="mt-3 text-lg opacity-90">ನಿಮ್ಮ ಭಾಷೆಯಲ್ಲಿ ಮಾತನಾಡಿ। अपनी भाषा में बोलिए। మీ భాషలో మాట్లాడండి. உங்கள் மொழியில் பேசுங்கள்.</p>
          <ul className="mt-5 space-y-2"><li className="flex gap-3"><LuMic className="mt-1 text-marigold" />Speak to find help, book a doctor or ask a health question</li><li className="flex gap-3"><LuStethoscope className="mt-1 text-marigold" />Doctor-approved reports with prescription safety checks</li></ul>
        </section>
        <a href="#/emergency" className="btn btn-alert w-full !min-h-14 !text-lg"><LuSiren />{t("Emergency help")}</a>
      </div>
      <section className="panel space-y-3">
        <h2>Try it now</h2>
        {voice.on && <button className="btn w-full !bg-marigold !text-ink" onClick={talk}>Sign in or register by voice</button>}
        <div className="grid grid-cols-2 gap-2"><button className="btn" disabled={busy} onClick={() => enter("/auth/demo/patient")}><LuUserRound />Demo patient</button><button className="btn !bg-ink" disabled={busy} onClick={() => enter("/auth/demo/doctor")}><LuStethoscope />Demo doctor</button></div>
        <div className="flex gap-2 pt-3 border-t border-line">{[["in", "Sign in"], ["up", "Create account"]].map(([v, l]) => <button key={v} className="chip" aria-pressed={mode === v} onClick={() => { setMode(v as any); setError(""); }}>{l}</button>)}</div>
        <form className="space-y-3" onSubmit={(e) => { e.preventDefault(); enter(mode === "in" ? "/auth/login" : "/auth/register", mode === "in" ? { email: f.email, password: f.password } : { ...f, role, language: lang, birth_year: Number(f.birth_year) || null, details }); }}>
          {mode === "up" && <><div className="flex gap-2">{[["patient", "I am a patient"], ["doctor", "I am a doctor"]].map(([v, l]) => <button type="button" key={v} className="chip" aria-pressed={role === v} onClick={() => setRole(v)}>{l}</button>)}</div>
            {input("name", "Full name", { autoComplete: "name", minLength: 2 })}</>}
          {input("email", "Email", { type: "email", autoComplete: "email" })}
          {input("password", "Password", { type: "password", minLength: mode === "up" ? 8 : 1, autoComplete: mode === "up" ? "new-password" : "current-password" })}
          {mode === "up" && role === "patient" && input("birth_year", "Year of birth", { inputMode: "numeric", pattern: "(19|20)\\d{2}" })}
          {mode === "up" && role === "patient" && <fieldset className="space-y-3 rounded-xl border border-line p-3"><legend className="font-semibold px-1">Health details for your doctor</legend><DetailFields value={details} onChange={setDetails} conditionsBox /></fieldset>}
          {mode === "up" && role === "doctor" && <><Field label="Specialty"><select className="field" value={f.specialty} onChange={(e) => setF({ ...f, specialty: e.target.value })}>{SPECIALTIES.map((s) => <option key={s}>{s}</option>)}</select></Field>{input("registration_no", "Medical registration number")}</>}
          {mode === "up" && <label className="flex gap-3"><input type="checkbox" required className="w-5 h-5 mt-1 accent-teal" checked={f.accept_terms} onChange={(e) => setF({ ...f, accept_terms: e.target.checked })} /><span>I accept the <button type="button" className="underline" onClick={() => setTerms(true)}>terms and privacy notice</button> and consent to my health data being processed.</span></label>}
          {error && <Note tone="bad">{error}</Note>}
          <button className="btn w-full" disabled={busy}>{busy ? "Please wait…" : mode === "in" ? "Sign in" : "Create account"}</button>
        </form>
      </section>
      {terms && <Terms onClose={() => setTerms(false)} />}
    </div>
  );
}

function VoiceChoice() {
  const { lang } = useApp();
  const [, refresh] = useState(0);
  const [large, setLarge] = useState(document.documentElement.classList.contains("large-text"));
  useEffect(() => { const again = () => refresh((n) => n + 1); window.speechSynthesis?.addEventListener("voiceschanged", again); return () => window.speechSynthesis?.removeEventListener("voiceschanged", again); }, []);
  const voices = voicesFor(lang);
  return <section className="panel space-y-2"><h3>Pulse's speaking voice</h3>
    <select className="field" aria-label="Speaking voice" value={voiceSetting.get(lang) || voices[0]?.name || ""} onChange={(e) => { voiceSetting.set(lang, e.target.value); refresh((n) => n + 1); speak(say1("ok", lang) + " " + say1("tell", lang), lang); }}>
      {!voices.length && <option value="">No voice for this language on this device</option>}{voices.map((v) => <option key={v.name} value={v.name}>{v.name} ({v.lang})</option>)}</select>
    <button className="btn btn-quiet btn-sm" onClick={() => speak(say1("welcome", lang), lang)}>Hear this voice</button>
    <p className="text-sm text-muted">The choices come from your phone or browser. Indian voices are listed first.</p>
    <label className="flex gap-3 min-h-10 items-center"><input type="checkbox" className="w-5 h-5 accent-teal" checked={large} onChange={(e) => { setLarge(e.target.checked); document.documentElement.classList.toggle("large-text", e.target.checked); try { localStorage.setItem("large", e.target.checked ? "1" : ""); } catch { /* ignore */ } }} />Larger text</label>
  </section>;
}

export function Account() {
  const { user, setSession, setLang } = useApp();
  const t = useT();
  const [f, setF] = useState({ ...user!, birth_year: user!.birth_year || "" });
  const [message, setMessage] = useState("");
  const [terms, setTerms] = useState(false);
  return (
    <div className="max-w-lg mx-auto space-y-3">
      <h1>{t("Account")}</h1>
      <form className="panel space-y-3" onSubmit={(e) => { e.preventDefault(); api("/me", { method: "PUT", body: { ...f, birth_year: Number(f.birth_year) || null } }).then((u) => { setSession(u); setLang(u.language); setMessage("Saved."); }).catch((x) => setMessage(x.message)); }}>
        <p className="text-muted">{user!.email}</p>
        <Field label="Full name"><input className="field" value={f.name} onChange={(e) => setF({ ...f, name: e.target.value })} /></Field>
        <Field label="Phone"><input className="field" type="tel" value={f.phone} onChange={(e) => setF({ ...f, phone: e.target.value })} /></Field>
        <Field label="Preferred language"><select className="field" value={f.language} onChange={(e) => setF({ ...f, language: e.target.value })}>{Object.entries(LANGUAGES).map(([c, n]) => <option key={c} value={c}>{n}</option>)}</select></Field>
        <button className="btn w-full">Save changes</button>{message && <p role="status">{message}</p>}
      </form>
      {user!.role === "patient" && <><a className="btn w-full" href="#/details">Patient details and family</a><a className="btn btn-quiet w-full" href="#/translate">{t("Translate with your doctor")}</a></>}
      <VoiceChoice />
      <div className="panel"><h3>Install on your phone</h3><p className="text-muted">Android: open the browser menu and choose Install app. iPhone: tap Share, then Add to Home Screen.</p></div>
      <button className="underline min-h-11" onClick={() => setTerms(true)}>Terms and privacy</button>
      <button className="btn !bg-ink w-full" onClick={() => { setSession(null); go("/"); }}>Sign out</button>
      {terms && <Terms onClose={() => setTerms(false)} />}
    </div>
  );
}
