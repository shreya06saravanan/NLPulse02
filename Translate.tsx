// Face-to-face interpreter: each side taps their own button, sees the translation and hears it spoken.
import { useEffect, useRef, useState } from "react";
import { LuDownload, LuFlipVertical2, LuMic, LuSquare } from "react-icons/lu";
import { api, LANGUAGES, useLoad, when } from "../lib";
import { Feedback, Field, Note, SpeakButton, useApp, useT, Wave } from "../ui";
import { speak, stopSpeaking, useListen } from "../speech";
import { ask, cancelFlow, flow, say, say1, startVoice, yesNo } from "../voice";
import { Buddy } from "../buddy";
import { deviceTranslate, keyPoints } from "../health";
import { useVoice } from "../ui";

type Who = "doctor" | "patient";
type Turn = { id: number; who: Who; text: string; from: string; to: string; translation?: string; source?: string; error?: string; unclear?: boolean; pending?: boolean; confirmed?: boolean };

export function Translate() {
  const { user, lang } = useApp();
  const t = useT();
  const voice = useListen();
  const doctor = user!.role === "doctor";
  const [langs, setLangs] = useState<Record<Who, string>>({ doctor: doctor ? user!.language : "en", patient: !doctor && lang !== "en" ? lang : "hi" });
  const people = useLoad<any>(doctor ? "/patients" : "/profiles");
  const list: any[] = (doctor ? people.data : people.data?.profiles) || [];
  const [chosen, setChosen] = useState(0);
  const patient = list.find((p) => p.id === (chosen || (doctor ? list[0]?.id : people.data?.active))) || list[0];
  useEffect(() => { if (doctor && patient?.language && patient.language !== "en") setLangs((l) => ({ ...l, patient: patient.language })); }, [patient?.id]);
  const live = useVoice();
  const record = useRef({ consent: false, profile: 0 });
  const [turns, setTurns] = useState<Turn[]>([]);
  const [speaker, setSpeaker] = useState<Who>("doctor");
  const [draft, setDraft] = useState("");
  const [flip, setFlip] = useState(false);
  const [consent, setConsent] = useState(false);
  const [saved, setSaved] = useState("");
  const phrases = useLoad<{ speaker: Who; text: Record<string, string> }[]>("/phrases");
  const history = useLoad<any[]>("/translate/sessions");
  const counter = useRef(0);
  const end = useRef<HTMLDivElement>(null);
  useEffect(() => { end.current?.scrollIntoView({ block: "nearest" }); }, [turns.length]);

  const patch = (id: number, change: Partial<Turn>) => setTurns((all) => all.map((x) => (x.id === id ? { ...x, ...change } : x)));
  record.current = { consent, profile: patient?.id || 0 };
  /** Translate, speak, and keep a copy in the patient's record when both have agreed. */
  const translate = async (turn: Turn, aloud = true) => {
    patch(turn.id, { error: undefined, translation: undefined, pending: false });
    let translation = "", source = "";
    try { ({ translation, source } = await api("/translate", { body: { text: turn.text, source: turn.from, target: turn.to } })); patch(turn.id, { translation, source }); }
    catch (e: any) {
      // No AI key or no network: use the device translator, then the key symptoms we can recognise.
      const device = await deviceTranslate(turn.text, turn.from, turn.to);
      const points = device ? null : keyPoints(turn.text, turn.from, turn.to);
      const phrase = phrases.data?.find((p) => p.text[turn.from] === turn.text)?.text[turn.to];
      translation = phrase || device || points || "";
      source = phrase ? "phrasebook" : device ? "device translator, please check" : points ? "key points only" : "";
      patch(turn.id, translation ? { translation, source } : { error: e.message });
    }
    const { consent: agreed, profile } = record.current;
    if (agreed && profile) api("/logs", { body: { consent: true, profile_id: profile, who: turn.who, text: turn.text, lang_from: turn.from, lang_to: turn.to, translation, source, confirmed: !!turn.confirmed } }).then(() => setSaved("Saved to the patient's log.")).catch((e) => setSaved(e.message));
    if (translation && aloud && !turn.unclear && !speak(translation, turn.to)) patch(turn.id, { error: "Shown on screen only: this device has no voice for that language." });
    return translation;
  };
  const add = (who: Who, text: string, unclear = false) => {
    const other: Who = who === "doctor" ? "patient" : "doctor";
    // The patient's words are repeated back and confirmed before the doctor hears them.
    const turn: Turn = { id: ++counter.current, who, text, from: langs[who], to: langs[other], unclear, pending: who === "patient" };
    setTurns((all) => [...all, turn]);
    if (turn.pending) speak(`${say1("youSaid", turn.from)}: ${text}. ${say1("correct", turn.from)}`, turn.from);
    else translate(turn);
    return turn;
  };
  const accept = (turn: Turn) => { stopSpeaking(); translate({ ...turn, confirmed: true, unclear: false }); patch(turn.id, { confirmed: true, unclear: false }); };
  const reject = (turn: Turn) => { stopSpeaking(); setTurns((all) => all.filter((x) => x.id !== turn.id)); };
  const handsFree = () => { startVoice(); flow(async () => {
    let who: Who = "patient";
    for (let i = 0; i < 40; i++) {
      const other: Who = who === "patient" ? "doctor" : "patient";
      const heard = await ask(who === "patient" ? say1("tell", langs.patient) : "Doctor, please speak.", langs[who], 2);
      if (!heard) return;
      const turn: Turn = { id: ++counter.current, who, text: heard, from: langs[who], to: langs[other], pending: who === "patient" };
      setTurns((all) => [...all, turn]);
      if (who === "patient") {
        const ok = yesNo(await ask(`${say1("youSaid", turn.from)}: ${heard}. ${say1("correct", turn.from)}`, turn.from));
        if (ok !== true) { setTurns((all) => all.filter((x) => x.id !== turn.id)); continue; }
        turn.confirmed = true; patch(turn.id, { confirmed: true });
      }
      const result = await translate(turn, false);
      if (result) await say(result, turn.to);
      else await say(who === "patient" ? "This could not be translated. Please read it on the screen, or ask the patient to say it more simply." : say1("sorry", turn.to), who === "patient" ? "en" : turn.to);
      who = other;
    }
  }); };
  useEffect(() => () => cancelFlow(), []);
  const mic = (who: Who) => {
    if (voice.listening) { voice.stop(); if (who === speaker) return; }
    stopSpeaking(); setSpeaker(who); voice.start(langs[who], (text, confidence) => add(who, text, confidence > 0 && confidence < 0.6));
  };
  const correct = (turn: Turn) => {
    const better = prompt("Correct the translation", turn.translation || "");
    if (!better || better.trim().length < 2) return;
    patch(turn.id, { translation: better, source: "your correction", error: undefined });
    api("/corrections", { body: { kind: "translation", source_text: turn.text, original: turn.translation || "", corrected: better, source: turn.from, target: turn.to } }).catch((e) => patch(turn.id, { error: e.message }));
  };
  const reword = (turn: Turn) => {
    const text = prompt("Correct what was heard", turn.text);
    if (!text?.trim()) return;
    patch(turn.id, { text, unclear: false }); if (!turn.pending) translate({ ...turn, text, unclear: false });
  };
  const transcript = turns.map((x) => `${x.who === "doctor" ? "Doctor" : "Patient"}: ${x.text}\n  → ${x.translation || "(not translated)"}`).join("\n\n");
  const download = () => {
    const a = Object.assign(document.createElement("a"), { href: URL.createObjectURL(new Blob([transcript], { type: "text/plain;charset=utf-8" })), download: "conversation.txt" });
    a.click(); URL.revokeObjectURL(a.href);
  };
  const side = (who: Who) => (
    <div className={`rounded-2xl p-3 ${who === "doctor" ? "bg-ink text-white" : "bg-marigold"}`}>
      <select className="w-full bg-transparent font-semibold min-h-10" aria-label={`${who} language`} value={langs[who]} onChange={(e) => setLangs({ ...langs, [who]: e.target.value })}>
        {Object.entries(LANGUAGES).map(([c, n]) => <option className="text-ink" key={c} value={c}>{n}</option>)}</select>
      <button onClick={() => mic(who)} className="w-full flex flex-col items-center gap-1 py-3 font-bold">
        <span className={`grid place-items-center w-16 h-16 rounded-full ${who === "doctor" ? "bg-marigold text-ink" : "bg-ink text-white"}`}>{voice.listening && speaker === who ? <LuSquare size={26} /> : <LuMic size={28} />}</span>
        {t(who === "doctor" ? "Doctor speaks" : "Patient speaks")}
      </button>
    </div>);

  return (
    <div className="max-w-2xl mx-auto space-y-3">
      <h1>{t("Translate with your doctor")}</h1>
      <Note tone="warn">Offline, ready sentences translate fully. Other speech may give key points only. Confirm medicines, doses and allergies, and use a human interpreter for serious decisions.</Note>
      <section className="panel space-y-3">
        <Field label="Patient"><select className="field" aria-label="Patient" value={patient?.id || ""} onChange={(e) => setChosen(Number(e.target.value))}>{list.map((p) => <option key={p.id} value={p.id}>{p.name}</option>)}</select></Field>
        <label className="flex gap-3"><input type="checkbox" className="w-5 h-5 mt-1 shrink-0 accent-teal" checked={consent} onChange={(e) => setConsent(e.target.checked)} />Doctor and patient both agree to save these voice exchanges in this patient's log.</label>
        <button className="btn w-full" onClick={handsFree}>Start hands-free conversation</button>
        {live.on && <div className="flex items-center gap-3"><Buddy size={56} mood={live.status === "idle" ? "idle" : live.status} /><p className="flex-1">{live.status === "listening" ? live.heard || "Listening" : live.said}</p></div>}
        {saved && <p role="status" className="text-teal">{saved}</p>}
      </section>
      <button className="chip gap-2" aria-pressed={flip} onClick={() => setFlip(!flip)}><LuFlipVertical2 />Turn patient text to face them</button>
      <div className="panel min-h-48 space-y-3" aria-live="polite">
        {!turns.length && <p className="text-muted text-center py-10">Place the phone between you. Tap a button below, speak one or two sentences, then pause.</p>}
        {turns.map((x) => <div key={x.id} className={`max-w-[90%] rounded-2xl p-3 ${x.who === "doctor" ? "bg-teal-soft" : "ml-auto bg-marigold-soft"} ${flip && x.who === "doctor" ? "rotate-180" : ""}`}>
          <p className="text-sm text-muted">{x.who === "doctor" ? "Doctor" : "Patient"}: {x.text}</p>
          {x.pending ? <div className="space-y-1"><p className="font-semibold">{say1("correct", x.from)}</p><div className="flex gap-2"><button className="btn btn-sm" onClick={() => accept(x)}>Yes, translate</button><button className="btn btn-quiet btn-sm" onClick={() => reject(x)}>No, say again</button></div></div>
            : <p className="text-xl font-semibold" lang={x.to}>{x.translation ?? (x.error ? "" : "Translating…")}</p>}
          {x.unclear && <p className="text-sm text-alert font-semibold">Heard unclearly. Check the words, or ask to repeat.</p>}
          {x.error && <p className="text-sm text-alert">{x.error}</p>}
          <div className="flex flex-wrap gap-x-4 items-center text-sm">
            {x.translation && <SpeakButton text={x.translation} lang={x.to} />}
            <button className="underline min-h-10" onClick={() => reword(x)}>Fix words</button>
            <button className="underline min-h-10" onClick={() => correct(x)}>Fix translation</button>
            {!x.translation && x.error && <button className="underline min-h-10" onClick={() => translate(x)}>Retry</button>}
            {x.source && <span className="text-muted">{x.source}</span>}
          </div></div>)}
        <div ref={end} />
      </div>
      <div className="sticky bottom-20 md:bottom-3 z-20 bg-mist py-1">
        {voice.listening && <div className="panel mb-2 text-center"><span className="text-teal"><Wave on /></span><p>{voice.interim || t("Listening")}</p></div>}
        {voice.error && <Note tone="warn">{voice.error}</Note>}
        <div className="grid grid-cols-2 gap-2">{side("doctor")}{side("patient")}</div>
      </div>
      <form className="panel flex flex-wrap gap-2" onSubmit={(e) => { e.preventDefault(); if (draft.trim()) { add(speaker, draft.trim()); setDraft(""); } }}>
        <select className="field !w-auto" aria-label="Who is typing" value={speaker} onChange={(e) => setSpeaker(e.target.value as Who)}><option value="doctor">Doctor</option><option value="patient">Patient</option></select>
        <input className="field flex-1 !w-40" aria-label="Type a sentence" placeholder={t("Type here")} value={draft} maxLength={1000} onChange={(e) => setDraft(e.target.value)} />
        <button className="btn" disabled={!draft.trim()}>{t("Send")}</button>
      </form>
      <details className="panel"><summary className="font-semibold cursor-pointer">Ready sentences (work without an AI key)</summary>
        {(["doctor", "patient"] as Who[]).map((who) => <div key={who} className="mt-3"><h3 className="capitalize">{who}</h3><div className="flex flex-wrap gap-2 mt-1">
          {phrases.data?.filter((p) => p.speaker === who).map((p) => <button key={p.text.en} className="chip !whitespace-normal text-left" disabled={!p.text[langs[who]]} onClick={() => add(who, p.text[langs[who]])}>{p.text[langs[who]] || p.text.en}</button>)}</div></div>)}
        <p className="text-sm text-muted mt-2">Available for English, Hindi, Kannada, Telugu and Tamil.</p></details>
      {!!turns.length && <div className="panel space-y-2">
        <div className="flex gap-2"><button className="btn btn-sm" disabled={!consent} onClick={() => api("/translate/sessions", { body: { doctor_lang: langs.doctor, patient_lang: langs.patient, turns, consent } }).then(() => { setSaved("Transcript saved."); history.reload(); }).catch((e) => setSaved(e.message))}>Save transcript</button>
          <button className="btn btn-quiet btn-sm" onClick={download}><LuDownload />Download</button></div></div>}
      {!!history.data?.length && <details className="panel"><summary className="font-semibold cursor-pointer">Saved conversations</summary>{history.data.map((s) => <details key={s.id} className="py-2"><summary className="cursor-pointer">{when(s.consent_at)}, {LANGUAGES[s.doctor_lang]} and {LANGUAGES[s.patient_lang]}</summary>
        {s.turns.map((x: Turn, i: number) => <p key={i} className="py-1"><span className="text-muted">{x.who}: {x.text}</span><br />{x.translation}</p>)}</details>)}</details>}
      <Feedback module="translation" />
    </div>
  );
}
