// Symptom report: speak or type, answer two follow-ups, hear it read back, confirm, then book.
import { useEffect, useRef, useState } from "react";
import { LuCheck, LuPlus } from "react-icons/lu";
import { api, go, handoff, useLoad, type Doctor, type Profile } from "../lib";
import { analyse, detectLang, deviceTranslate, LANGUAGE_NAMES, LANGS, reportText, symptomName, urgentIn, type Intake as Report } from "../health";
import { BilingualReport } from "../clinical";
import { Buddy, Celebrate } from "../buddy";
import { Dictate, Field, Note, useApp, useVoice } from "../ui";
import { ask, cancelFlow, flow, say, say1, yesNo } from "../voice";
import { Initials } from "./Doctors";
import C from "../content.json";

export function Intake() {
  const { lang } = useApp();
  const voice = useVoice();
  const profiles = useLoad<{ active: number; profiles: Profile[] }>("/profiles");
  const person = profiles.data?.profiles.find((p) => p.id === profiles.data!.active);
  const [speech, setSpeech] = useState((LANGS as readonly string[]).includes(lang) ? lang : "en");
  const [text, setText] = useState(handoff.narrative || "");
  const [report, setReport] = useState<Report | null>(null);
  const [confirmed, setConfirmed] = useState(false);
  const [suggested, setSuggested] = useState<{ specialty: string; doctors: Doctor[]; urgent: boolean } | null>(null);
  const [urgent, setUrgent] = useState(false);
  const running = useRef(false);

  const check = (words: string) => { if (urgentIn(words, C.redFlags)) setUrgent(true); };
  const build = (words: string, language: string, earlier?: Report) => { check(words); const next = analyse(words, language, earlier); setReport(next); setConfirmed(false); return next; };
  const confirm = async (final: Report) => {
    const english = final.lang === "en" ? null : await deviceTranslate(final.words.join(". "), final.lang, "en");
    const done = english ? { ...final, device: english } : final;
    setReport(done); setConfirmed(true);
    handoff.intake = done; handoff.summary = reportText(done, "en");
    // Route on what the patient has, leaving out anything they said they do not have.
    const complaint = done.symptoms.map((id) => symptomName(id, "en")).join(", ") || done.words.join(" ");
    api("/triage", { body: { text: complaint.slice(0, 1500), language: speech } }).then(setSuggested).catch(() => {});
  };

  const dialog = () => flow(async () => {
    running.current = true;
    for (let attempt = 0; attempt < 3; attempt++) {
      const first = await ask(say1("tell", speech), speech);
      if (!first) return;
      let r = build(first, speech);
      if (urgentIn(first, C.redFlags)) await say((C.emergencyReply as any)[speech] || C.emergencyReply.en, speech);
      if (!r.amount) r = build(await ask(say1("howLong", speech), speech), speech, r);
      if (!r.severity) r = build(await ask(say1("howBad", speech), speech), speech, r);
      for (let i = 0; i < 3; i++) {
        const extra = await ask(say1("more", speech), speech, 1);
        if (!extra || (yesNo(extra) === false && extra.split(" ").length < 4)) break;
        if (yesNo(extra) !== true || extra.split(" ").length > 3) r = build(extra, speech, r);
      }
      await say(reportText(r, speech), speech);
      const answer = yesNo(await ask(say1("correct", speech), speech));
      if (answer === true) { await confirm(r); return; }
      if (answer === null) return;
    }
  });
  useEffect(() => {
    const narrative = handoff.narrative; handoff.narrative = undefined;
    if (narrative) build(narrative, detectLang(narrative, speech));
    const timer = voice.on && !narrative ? setTimeout(dialog, 900) : undefined;
    return () => { clearTimeout(timer); if (running.current) cancelFlow(); };
  }, []);

  const book = (id: number) => { handoff.doctor = id; go(`/doctors/${id}`); };
  return (
    <div className="max-w-2xl mx-auto space-y-3">
      <h1>Symptom report</h1>
      {person && <p>For <strong>{person.name}</strong>{person.age ? `, ${person.age} years` : ""}. <button className="underline min-h-10" onClick={() => window.dispatchEvent(new Event("who-today"))}>Change person</button></p>}
      {urgent && <a href="#/emergency" className="btn btn-alert w-full">This may be urgent. Get emergency help</a>}
      {!confirmed && <section className="panel space-y-3">
        <div className="flex items-center gap-3"><Buddy size={70} mood={voice.status === "idle" ? "idle" : voice.status} /><p className="flex-1 text-lg">{say1("tell", speech)}</p></div>
        <Field label="Language I am speaking or typing"><select className="field" value={speech} onChange={(e) => setSpeech(e.target.value)}>{LANGS.map((l) => <option key={l} value={l}>{LANGUAGE_NAMES[l]}</option>)}</select></Field>
        {voice.on && <button className="btn w-full" onClick={dialog}>Start talking</button>}
        <textarea className="field" rows={4} maxLength={1500} aria-label="Your problem" placeholder="For example: I have had fever and cough for three days" value={text} onChange={(e) => setText(e.target.value)} />
        {!voice.on && <Dictate lang={speech} label="Speak my problem" onText={(s) => setText((v) => `${v} ${s}`.trim())} />}
        <button className="btn w-full" disabled={text.trim().length < 3} onClick={() => build(text, detectLang(text, speech))}>Create report</button>
      </section>}
      {report && <section className="panel space-y-3">
        <h2>{confirmed ? "Report confirmed" : say1("correct", report.lang)}</h2>
        <BilingualReport key={report.lang} intake={report} other={report.lang} />
        {!report.amount && !confirmed && <div className="flex flex-wrap gap-2"><span className="w-full">{say1("howLong", report.lang)}</span>{[1, 3, 7].map((n) => <button key={n} className="chip" onClick={() => setReport({ ...report, amount: n, unit: "day" })}>{n} day{n > 1 ? "s" : ""}</button>)}<button className="chip" onClick={() => setReport({ ...report, amount: 1, unit: "month" })}>1 month</button></div>}
        {!report.severity && !confirmed && <div className="flex flex-wrap gap-2"><span className="w-full">{say1("howBad", report.lang)}</span>{["mild", "moderate", "severe"].map((s) => <button key={s} className="chip capitalize" onClick={() => setReport({ ...report, severity: s })}>{s}</button>)}</div>}
        <p className="text-sm text-muted">This report repeats what you told us. It is not a diagnosis.</p>
        {!confirmed ? <div className="grid grid-cols-2 gap-2"><button className="btn btn-quiet" onClick={() => { setReport(null); setText(report.words.join(". ")); }}>No, change it</button><button className="btn" onClick={() => confirm(report)}><LuCheck />Yes, this is right</button></div>
          : <button className="btn btn-quiet" onClick={() => { setConfirmed(false); setText(""); }}><LuPlus />Change or add details</button>}
      </section>}
      {confirmed && <><Celebrate />{handoff.doctor ? <button className="btn w-full" onClick={() => book(handoff.doctor!)}>Continue booking with your chosen doctor</button> : null}
        {suggested && <section className="panel"><h2>Suggested: {suggested.specialty}</h2><ul className="rows">{suggested.doctors.map((d) => <li key={d.id} className="flex items-center gap-3 py-3"><Initials name={d.name} /><div className="flex-1 min-w-0"><p className="font-semibold">{d.name}</p><p className="text-sm text-muted">{d.specialty}, ₹{d.fee}</p></div><button className="btn btn-sm" aria-label={`Book ${d.name}`} onClick={() => book(d.id)}>Book</button></li>)}</ul>
          <a className="underline text-teal" href="#/doctors" onClick={() => { handoff.doctor = undefined; }}>See all doctors</a></section>}</>}
      {!confirmed && !report && <Note>No symptom is added unless you say or type it.</Note>}
    </div>
  );
}
