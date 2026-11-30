// Write → review → listen → verify identity → finalise. The server enforces every one of these steps.
import { useEffect, useState } from "react";
import { LuCheck, LuPlus, LuTrash2, LuTriangleAlert, LuVolume2 } from "react-icons/lu";
import { api, useLoad } from "../lib";
import { Dictate, Field, Loading, Note } from "../ui";
import { speak, stopSpeaking } from "../speech";
import { BilingualReport, PatientSummary } from "../clinical";
import { useApp } from "../ui";

const FREQUENCIES = ["Once a day", "Twice a day", "Three times a day", "Four times a day", "At bedtime", "Only when needed"];
const BLANK = { name: "", dose: "", frequency: "", duration: "", instructions: "" };
const TEXTS: [string, string][] = [["conditions", "Medical conditions and findings"], ["diagnosis", "Diagnosis"]];
const AFTER: [string, string][] = [["pharmacy", "Pharmacy details"], ["advice", "Advice and recommendations"], ["follow_up", "Follow-up"]];

const script = (patient: any, c: any) => [
  `Report for ${patient.name}${patient.age ? `, age ${patient.age}` : ""}${patient.gender ? `, ${patient.gender}` : ""}. Allergies: ${patient.allergies || "none recorded"}.`,
  `Current ailments: ${patient.ailments.map((a: any) => a.name).join(", ") || "none recorded"}. Current medicines: ${patient.current_medicines || "none recorded"}.`,
  ...TEXTS.map(([k, l]) => `${l}: ${c[k] || "not entered"}.`),
  c.medicines.length ? `Prescription. ${c.medicines.length} medicine${c.medicines.length > 1 ? "s" : ""}.` : "No medicines prescribed.",
  ...c.medicines.map((m: any, i: number) => `Medicine ${i + 1}: ${m.name}. Dose ${m.dose}. ${m.frequency}. For ${m.duration}. ${m.instructions}.`),
  ...AFTER.map(([k, l]) => `${l}: ${c[k] || "not entered"}.`), "End of report.",
].join("\n");

export function ReportEditor({ id }: { id: number }) {
  const load = useLoad<any>(`/reports/${id}`);
  const { user } = useApp();
  const [ongoing, setOngoing] = useState(false);
  const [view, setView] = useState<any>(null);
  const [c, setC] = useState<any>(null);
  const [dirty, setDirty] = useState(false);
  const [error, setError] = useState("");
  const [heard, setHeard] = useState<"" | "playing" | "speech" | "manual">("");
  const [verify, setVerify] = useState({ patient_name: "", birth_year: "", accept_responsibility: false, warnings_reviewed: false });
  useEffect(() => { if (load.data) { setView(load.data); setC(load.data.content); } }, [load.data]);
  if (!view || !c) return <Loading error={load.error} retry={load.reload} />;

  const locked = view.status === "finalized";
  const edit = (change: any) => { stopSpeaking(); setHeard(""); setDirty(true); setC((old: any) => ({ ...old, ...(typeof change === "function" ? change(old) : change) })); };
  const editMed = (i: number, change: any) => edit({ medicines: c.medicines.map((m: any, n: number) => (n === i ? { ...m, ...change } : m)) });
  const run = async (path: string, options?: any) => {
    setError("");
    try { const next = await api(`/reports/${id}${path}`, options); setView(next); setC(next.content); setDirty(false); return next; }
    catch (e: any) { setError(e.message); }
  };
  const listen = () => {
    setHeard("playing");
    const fallback = () => { setError("This device cannot read aloud. Read the full report on screen, then confirm."); setHeard("manual"); };
    const started = speak(script(view.patient, c), "en", (completed, problem) => {
      if (completed) setHeard("speech");
      else if (problem && problem !== "interrupted" && problem !== "canceled") fallback();
    });
    if (!started) return fallback();
    // Some devices have no speech engine and stay silent without reporting an error.
    setTimeout(() => { if (!speechSynthesis.speaking && !speechSynthesis.pending) setHeard((h) => (h === "playing" ? (fallback(), "manual") : h)); }, 4000);
  };
  const confirmListen = () => run("/read-back", { body: { content_hash: view.content_hash, method: heard === "manual" ? "manual" : "speech" } });
  const step = locked ? 4 : view.read_back_done ? 3 : view.status === "in_review" ? 2 : 1;

  return (
    <div className="max-w-2xl mx-auto space-y-3">
      <h1>Consultation report</h1>
      <ol className="grid grid-cols-4 gap-1 text-sm">{["Write", "Listen", "Verify", "Final"].map((label, i) => <li key={label} className={`border-t-4 pt-1 ${i + 1 <= step ? "border-teal font-semibold" : "border-line text-muted"}`}>{label}</li>)}</ol>
      <Note tone={locked ? "good" : "warn"}>{locked ? "Final and approved. It can no longer be edited." : view.status === "in_review" ? "In review. Not visible to the patient." : "Draft. Not visible to the patient."}</Note>
      <section className="panel space-y-2"><h2>{view.patient.name}</h2><PatientSummary p={view.patient} />
        {view.intake ? <BilingualReport intake={view.intake} other={user!.language} choose /> : <p className="text-muted whitespace-pre-wrap">{view.symptoms}</p>}</section>

      <fieldset disabled={locked} className="space-y-3">
        {TEXTS.map(([k, label]) => <div key={k} className="panel"><Field label={label}><textarea className="field" rows={3} value={c[k]} onChange={(e) => edit({ [k]: e.target.value })} /></Field>
          {!locked && <Dictate lang="en" onText={(s) => edit((old: any) => ({ [k]: `${old[k]} ${s}`.trim() }))} />}</div>)}
        <section className="panel space-y-3"><h2>Prescribed medicines</h2>
          {c.medicines.map((m: any, i: number) => <div key={i} className="rounded-xl border border-line p-3 grid grid-cols-2 gap-2">
            <input className="field col-span-2" aria-label="Medicine name" placeholder="Medicine name" value={m.name} onChange={(e) => editMed(i, { name: e.target.value })} />
            <input className="field" aria-label="Dose" placeholder="Dose, e.g. 500 mg" value={m.dose} onChange={(e) => editMed(i, { dose: e.target.value })} />
            <input className="field" aria-label="Duration" placeholder="Duration, e.g. 5 days" value={m.duration} onChange={(e) => editMed(i, { duration: e.target.value })} />
            <select className="field col-span-2" aria-label="How often" value={m.frequency} onChange={(e) => editMed(i, { frequency: e.target.value })}><option value="">How often?</option>{FREQUENCIES.map((f) => <option key={f}>{f}</option>)}</select>
            <input className="field col-span-2" aria-label="Instructions" placeholder="Instructions, e.g. after food" value={m.instructions} onChange={(e) => editMed(i, { instructions: e.target.value })} />
            {!locked && <button type="button" className="col-span-2 justify-self-start flex items-center gap-1 text-alert min-h-10" onClick={() => edit({ medicines: c.medicines.filter((_: any, n: number) => n !== i) })}><LuTrash2 />Remove medicine</button>}
          </div>)}
          {!locked && <button type="button" className="btn btn-quiet btn-sm" onClick={() => edit({ medicines: [...c.medicines, { ...BLANK }] })}><LuPlus />Add medicine</button>}
        </section>
        {AFTER.map(([k, label]) => <div key={k} className="panel"><Field label={label}><textarea className="field" rows={2} value={c[k]} onChange={(e) => edit({ [k]: e.target.value })} /></Field>
          {!locked && <Dictate lang="en" onText={(s) => edit((old: any) => ({ [k]: `${old[k]} ${s}`.trim() }))} />}</div>)}
      </fieldset>

      {!locked && <>
        {view.status !== "new" && !dirty && <section className="panel space-y-2"><h2>Prescription safety check</h2>
          {view.safety.blockers.map((x: string) => <Note key={x} tone="bad"><strong>Must fix:</strong> {x}</Note>)}
          {view.safety.warnings.map((x: string) => <Note key={x} tone="warn"><LuTriangleAlert className="inline mr-1" />{x}</Note>)}
          {!view.safety.blockers.length && !view.safety.warnings.length && <Note>No problems found by the basic checks.</Note>}
          <p className="text-sm text-muted">These checks cover a small list of common medicines. They do not replace your clinical judgement.</p></section>}
        {error && <Note tone="bad">{error}</Note>}
        {(dirty || view.status === "new") && <button className="btn w-full" onClick={() => run("", { method: "PUT", body: c })}>Save draft and check safety</button>}
        {!dirty && view.status === "draft" && <button className="btn w-full" disabled={view.safety.blockers.length > 0} onClick={() => run("/review", { method: "POST" })}>Start review</button>}
        {!dirty && view.status === "in_review" && !view.read_back_done && <section className="panel space-y-3"><h2>Listen to the whole report</h2>
          <p className="whitespace-pre-wrap bg-mist rounded-lg p-3">{script(view.patient, c)}</p>
          <button className="btn w-full" disabled={heard === "playing"} onClick={listen}><LuVolume2 />{heard === "playing" ? "Reading aloud…" : "Read report aloud"}</button>
          {heard === "playing" && <button className="btn btn-quiet w-full" onClick={() => { stopSpeaking(); setHeard(""); }}>Stop</button>}
          <button className="btn w-full !bg-ink" disabled={heard !== "speech" && heard !== "manual"} onClick={confirmListen}><LuCheck />{heard === "manual" ? "I read it all and it is correct" : "I heard it all and it is correct"}</button></section>}
        {!dirty && view.read_back_done && <form className="panel space-y-3" onSubmit={(e) => { e.preventDefault(); run("/finalize", { body: { ...verify, ongoing, birth_year: Number(verify.birth_year) || 0 } }); }}><h2>Verify the patient and approve</h2>
          <p className="text-muted">Ask the patient for their name and year of birth.</p>
          <Field label="Patient's full name"><input className="field" required value={verify.patient_name} onChange={(e) => setVerify({ ...verify, patient_name: e.target.value })} /></Field>
          <Field label="Year of birth"><input className="field" required inputMode="numeric" pattern="\d{4}" value={verify.birth_year} onChange={(e) => setVerify({ ...verify, birth_year: e.target.value })} /></Field>
          {!!view.safety.warnings.length && <label className="flex gap-3"><input type="checkbox" required className="w-5 h-5 mt-1 accent-teal" checked={verify.warnings_reviewed} onChange={(e) => setVerify({ ...verify, warnings_reviewed: e.target.checked })} />I have checked each safety warning above.</label>}
          <label className="flex gap-3"><input type="checkbox" required className="w-5 h-5 mt-1 accent-teal" checked={verify.accept_responsibility} onChange={(e) => setVerify({ ...verify, accept_responsibility: e.target.checked })} />I am the treating doctor. I have verified the patient, obtained consent, checked every medicine and dose, and accept clinical responsibility for this report.</label>
          <label className="flex gap-3"><input type="checkbox" className="w-5 h-5 mt-1 accent-teal" checked={ongoing} onChange={(e) => setOngoing(e.target.checked)} />This diagnosis is a continuing condition. Add it to the patient's current ailments.</label>
          <button className="btn w-full">Finalise and send to patient</button></form>}
      </>}
    </div>
  );
}
