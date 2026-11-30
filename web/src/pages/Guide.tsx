// Health guidance chat, symptom check with clarification and confirmation, and the video library.
import { useEffect, useRef, useState } from "react";
import { LuPlay, LuSend, LuTrash2 } from "react-icons/lu";
import { api, go, handoff, useLoad, type Doctor, type Video } from "../lib";
import { Dictate, Empty, Feedback, Field, Loading, Note, Sheet, SpeakButton, useApp, useT } from "../ui";
import { speak } from "../speech";
import { DISEASES } from "../diseases";
import { Initials } from "./Doctors";

export const VideoList = ({ items }: { items: Video[] }) => <ul className="rows">{items.map((v) => <li key={v.url}><a className="flex gap-3 py-2.5" target="_blank" rel="noreferrer" href={v.url}>
  <span className="grid place-items-center w-14 h-10 rounded-lg bg-ink text-marigold shrink-0"><LuPlay /></span><span><span className="block font-semibold leading-snug">{v.title}</span><span className="block text-sm text-muted">{v.source}</span></span></a></li>)}</ul>;

type Turn = { question: string; answer?: any; error?: string };

function Ask() {
  const { lang, llm } = useApp();
  const t = useT();
  const [turns, setTurns] = useState<Turn[]>([]);
  const [text, setText] = useState("");
  const [busy, setBusy] = useState(false);
  const [fix, setFix] = useState<Turn | null>(null);
  const [better, setBetter] = useState("");
  const [thanks, setThanks] = useState("");
  const end = useRef<HTMLDivElement>(null);

  const send = async (question: string, spoken = false) => {
    if (!question.trim() || busy) return;
    setBusy(true); setText(""); setTurns((x) => [...x, { question }]);
    let result: Partial<Turn>;
    try { const answer = await api("/guide/chat", { body: { text: question, language: lang } }); result = { answer }; if (spoken) speak(answer.answer, answer.language); }
    catch (e: any) { result = { error: e.message }; }
    setTurns((x) => x.map((turn, i) => (i === x.length - 1 ? { ...turn, ...result } : turn)));
    setBusy(false);
    setTimeout(() => end.current?.scrollIntoView({ block: "nearest" }), 50);
  };
  useEffect(() => { const q = handoff.question; handoff.question = undefined; if (q) send(q, true); }, []);

  return (
    <div className="space-y-3">
      {!llm && <Note tone="warn">AI key not set. Answers come from a built-in library in English, with safety notes in your language.</Note>}
      {!turns.length && <div className="flex flex-wrap gap-2">{["How can I prevent dengue?", "How do I lower blood pressure?", "What should I eat to avoid diabetes?", "How can I sleep better?"].map((q) => <button key={q} className="chip !whitespace-normal text-left" onClick={() => send(q)}>{q}</button>)}</div>}
      <div className="space-y-3" aria-live="polite">{turns.map((turn, i) => <div key={i} className="space-y-2">
        <p className="ml-auto w-fit max-w-[85%] rounded-2xl rounded-br-md bg-ink text-white px-4 py-2">{turn.question}</p>
        {turn.error ? <Note tone="bad">{turn.error} <button className="underline font-semibold" onClick={() => send(turn.question)}>Send again</button></Note>
          : !turn.answer ? <p className="text-muted">Thinking…</p> : <div className="panel rounded-bl-md space-y-2">
            {turn.answer.urgent && <a href="#/emergency" className="btn btn-alert w-full">{t("Emergency help")}</a>}
            <p className="whitespace-pre-wrap">{turn.answer.answer}</p>
            {!!turn.answer.videos.length && <VideoList items={turn.answer.videos} />}
            {turn.answer.resources.map((r: any) => <a key={r.url} className="block underline text-teal" target="_blank" rel="noreferrer" href={r.url}>{r.title}</a>)}
            <p className="text-sm bg-marigold-soft rounded-lg px-3 py-2">{turn.answer.safety_note}</p>
            <div className="flex flex-wrap items-center gap-x-4"><SpeakButton text={turn.answer.answer} lang={turn.answer.language} />
              <button className="min-h-10 text-muted underline" onClick={() => { setFix(turn); setBetter(""); setThanks(""); }}>Report a mistake</button>
              {turn.answer.source === "doctor-reviewed" && <span className="text-sm font-semibold text-teal">Reviewed by a doctor</span>}</div>
          </div>}
      </div>)}<div ref={end} /></div>
      <form className="panel !p-3" onSubmit={(e) => { e.preventDefault(); send(text); }}>
        <div className="flex gap-2"><input className="field" aria-label="Your question" placeholder={t("Type here")} value={text} maxLength={2000} onChange={(e) => setText(e.target.value)} />
          <button className="btn !px-4" aria-label={t("Send")} disabled={busy || !text.trim()}><LuSend /></button></div>
        <div className="flex justify-between items-start"><Dictate lang={lang} label={t("Tap and speak")} onText={(said) => send(said, true)} />
          {!!turns.length && <button type="button" className="flex items-center gap-1 min-h-11 text-muted" onClick={() => api("/guide/history", { method: "DELETE" }).then(() => setTurns([]))}><LuTrash2 />Clear</button>}</div>
      </form>
      {fix && <Sheet title="What should the answer say?" onClose={() => setFix(null)}>
        {thanks ? <Note>{thanks}</Note> : <div className="space-y-3"><textarea className="field" rows={4} value={better} onChange={(e) => setBetter(e.target.value)} />
          <p className="text-sm text-muted">A verified doctor checks every suggested correction before anyone else sees it.</p>
          <button className="btn w-full" disabled={better.trim().length < 2} onClick={() => api("/corrections", { body: { kind: "answer", source_text: fix.question, original: fix.answer.answer, corrected: better } }).then(() => setThanks("Sent to a doctor for review.")).catch((e) => setThanks(e.message))}>Send correction</button></div>}
      </Sheet>}
    </div>
  );
}

function Symptoms() {
  const { lang } = useApp();
  const t = useT();
  const [step, setStep] = useState(1);
  const [text, setText] = useState(handoff.symptoms || "");
  const [result, setResult] = useState<{ specialty: string; questions: string[]; urgent: boolean; doctors: Doctor[] } | null>(null);
  const [answers, setAnswers] = useState<string[]>([]);
  const [summary, setSummary] = useState("");
  const [error, setError] = useState("");
  useEffect(() => { handoff.symptoms = undefined; }, []);

  const start = () => api("/triage", { body: { text, language: lang } }).then((r) => { setResult(r); setAnswers([]); setStep(2); setError(""); }).catch((e) => setError(e.message));
  const confirm = () => { setSummary([`Main concern: ${text}`, ...result!.questions.map((q, i) => answers[i] ? `${q} ${answers[i]}` : "").filter(Boolean)].join("\n")); setStep(3); };
  // Answers such as "yes" to a danger question, or new warning words, are checked again.
  const finish = () => api("/triage", { body: { text: summary.slice(0, 2000), language: lang } }).then((r) => { setResult({ ...result!, doctors: r.doctors, specialty: r.specialty, urgent: result!.urgent || /harm|suicid/i.test(summary) && answers.some((a) => /^y/i.test(a || "")) }); setStep(4); }).catch((e) => setError(e.message));

  return (
    <div className="space-y-3">
      <ol className="flex gap-1.5" aria-label={`Step ${step} of 4`}>{[1, 2, 3, 4].map((n) => <li key={n} className={`h-1.5 flex-1 rounded-full ${n <= step ? "bg-teal" : "bg-line"}`} />)}</ol>
      {error && <Note tone="bad">{error}</Note>}
      {result?.urgent && <a href="#/emergency" className="btn btn-alert w-full">This may be urgent. Get emergency help</a>}
      {step === 1 && <div className="panel space-y-3"><Field label="Tell us what you are feeling" hint="Speak or type, in your own words."><textarea className="field" rows={4} maxLength={1500} value={text} onChange={(e) => setText(e.target.value)} /></Field>
        <Dictate lang={lang} label={t("Tap and speak")} onText={(s) => setText((v) => `${v} ${s}`.trim())} /><button className="btn w-full" disabled={text.trim().length < 3} onClick={start}>{t("Continue")}</button></div>}
      {step === 2 && <div className="panel space-y-4"><h2>A few questions to be sure</h2>{result!.questions.map((q, i) => <div key={q}><Field label={q}><input className="field" value={answers[i] || ""} onChange={(e) => { const next = [...answers]; next[i] = e.target.value; setAnswers(next); }} /></Field>
        <Dictate lang={lang} onText={(s) => setAnswers((a) => { const next = [...a]; next[i] = s; return next; })} /></div>)}
        <div className="flex gap-2"><button className="btn btn-quiet" onClick={() => setStep(1)}>Back</button><button className="btn flex-1" onClick={confirm}>{t("Continue")}</button></div></div>}
      {step === 3 && <div className="panel space-y-3"><h2>Is this right?</h2><p className="text-muted">Correct anything we got wrong. Your doctor will see exactly this.</p><textarea className="field" aria-label="Symptom summary" rows={8} value={summary} onChange={(e) => setSummary(e.target.value)} />
        <div className="flex gap-2"><button className="btn btn-quiet" onClick={() => setStep(2)}>Back</button><button className="btn flex-1" onClick={finish}>Yes, this is right</button></div></div>}
      {step === 4 && <div className="space-y-3"><div className="panel"><h2>Suggested: {result!.specialty}</h2><p className="text-muted">This points you to the kind of doctor to see. It is not a diagnosis.</p></div>
        {!result!.doctors.length ? <Empty title="No doctor is free in this specialty"><a className="underline" href="#/doctors">See all doctors</a></Empty> :
          <ul className="panel rows !py-1">{result!.doctors.map((d) => <li key={d.id} className="flex items-center gap-3 py-3"><Initials name={d.name} /><div className="flex-1 min-w-0"><p className="font-semibold">{d.name}</p><p className="text-sm text-muted">{d.specialty}, ₹{d.fee}</p></div>
            <button className="btn btn-sm" onClick={() => { handoff.summary = summary; go(`/doctors/${d.id}`); }}>Book</button></li>)}</ul>}
        <button className="btn btn-quiet w-full" onClick={() => { setStep(1); setText(""); setResult(null); }}>Start again</button></div>}
    </div>
  );
}

function Library() {
  const [q, setQ] = useState("");
  const found = DISEASES.filter((d) => `${d.name} ${d.aliases.join(" ")} ${d.signs} ${d.specialty}`.toLowerCase().includes(q.trim().toLowerCase()));
  return <div className="space-y-3">
    <Note tone="warn">{DISEASES.length} common conditions, available offline. This is general information, not every disease, and not a diagnosis. It names no medicines or doses.</Note>
    <input className="field" type="search" aria-label="Search conditions" placeholder="Search a condition or sign" value={q} onChange={(e) => setQ(e.target.value)} />
    <Dictate lang="en" label="Speak a condition" onText={(s) => setQ(s.replace(/[.?]$/, ""))} />
    {!found.length ? <Empty title="Not in the offline library">Book a doctor for anything that worries you.</Empty> : found.map((d) => <details key={d.name} className="panel"><summary className="cursor-pointer"><span className="font-semibold">{d.name}</span> <span className="text-sm text-muted">{d.specialty}</span></summary>
      <dl className="rows">{[["Common signs", d.signs], ["Care and prevention", d.care], ["Get medical help if", d.help]].map(([k, v]) => <div key={k} className="py-2"><dt className="text-sm text-muted">{k}</dt><dd>{v}</dd></div>)}</dl>
      <SpeakButton text={`${d.name}. Common signs: ${d.signs}. Care: ${d.care}. Get medical help if: ${d.help}.`} lang="en" /></details>)}
  </div>;
}

function Learn() {
  const videos = useLoad<Video[]>("/videos");
  const shared = useLoad<any[]>("/recommendations");
  if (!videos.data) return <Loading error={videos.error} retry={videos.reload} />;
  const topics = [...new Set(videos.data.map((v) => v.topic!))];
  return <div className="grid grid-cols-1 gap-3 md:grid-cols-2 items-start">
    {!!shared.data?.length && <section className="panel md:col-span-2"><h2>From your doctor</h2><VideoList items={shared.data.map((r) => ({ title: r.title, url: r.url, source: `${r.doctor_name}. ${r.note}` }))} /></section>}
    {topics.map((topic) => <section key={topic} className="panel"><h2 className="capitalize">{topic}</h2><VideoList items={videos.data!.filter((v) => v.topic === topic)} /></section>)}
  </div>;
}

export function Guide() {
  const t = useT();
  const read = () => location.hash.split("/")[2] || "ask";
  const tab = read();
  const tabs = [["ask", "Ask a health question"], ["symptoms", "Check symptoms"], ["library", "Library"], ["learn", "Videos"]];
  return (
    <div className="max-w-2xl mx-auto space-y-3">
      <h1>{t("Guide")}</h1>
      <div className="flex flex-wrap gap-2">{tabs.map(([id, label]) => <button key={id} className="chip shrink-0" aria-pressed={tab === id} onClick={() => go(`/guide/${id}`)}>{t(label)}</button>)}</div>
      {tab === "library" ? <Library /> : tab === "symptoms" ? <Symptoms /> : tab === "learn" ? <Learn /> : <Ask />}
      <Feedback module="guidance" />
    </div>
  );
}
