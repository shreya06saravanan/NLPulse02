// Doctor's schedule, patient records, resource sharing and review of suggested AI corrections.
import { useState } from "react";
import { LuFileText, LuShare2, LuTriangleAlert, LuVideo } from "react-icons/lu";
import { api, LANGUAGES, useLoad, when, type Appointment, type Video } from "../lib";
import { Empty, Field, Loading, Note, Sheet, useApp } from "../ui";
import { Badge } from "./Visits";
import { BilingualReport, PatientSummary } from "../clinical";
import { Logs } from "./Details";

export function Share({ patient, onClose }: { patient: { id: number; name: string }; onClose: () => void }) {
  const videos = useLoad<Video[]>("/videos");
  const [form, setForm] = useState({ title: "", url: "", note: "" });
  const [message, setMessage] = useState("");
  return <Sheet title={`Share with ${patient.name}`} onClose={onClose}>
    {message === "sent" ? <div className="space-y-3"><Note>Shared. It now appears on the patient's home screen and report.</Note><button className="btn w-full" onClick={onClose}>Done</button></div> :
      <form className="space-y-3" onSubmit={(e) => { e.preventDefault(); api("/recommendations", { body: { patient_id: patient.id, ...form } }).then(() => setMessage("sent")).catch((x) => setMessage(x.message)); }}>
        <Field label="Pick from the library"><select className="field" onChange={(e) => { const v = videos.data?.find((x) => x.url === e.target.value); if (v) setForm({ ...form, title: v.title, url: v.url }); }}><option value="">Choose a video</option>{videos.data?.map((v) => <option key={v.id} value={v.url}>{v.title} ({v.source})</option>)}</select></Field>
        <Field label="Title"><input className="field" required minLength={3} value={form.title} onChange={(e) => setForm({ ...form, title: e.target.value })} /></Field>
        <Field label="Link (YouTube or trusted website)"><input className="field" type="url" required placeholder="https://" value={form.url} onChange={(e) => setForm({ ...form, url: e.target.value })} /></Field>
        <Field label="Note to patient"><input className="field" maxLength={300} value={form.note} onChange={(e) => setForm({ ...form, note: e.target.value })} /></Field>
        {message && <Note tone="bad">{message}</Note>}
        <button className="btn w-full">Share resource</button>
      </form>}
  </Sheet>;
}

function Corrections() {
  const { data, reload } = useLoad<any[]>("/corrections/pending", 30000);
  const [error, setError] = useState("");
  if (!data?.length) return null;
  const review = (id: number, approve: boolean) => api(`/corrections/${id}/review`, { body: { approve } }).then(() => { setError(""); reload(); }).catch((e) => setError(e.message));
  return <section className="panel space-y-2"><h2>Suggested corrections to AI answers</h2>{error && <Note tone="bad">{error}</Note>}
    <ul className="rows">{data.map((c) => <li key={c.id} className="py-3 space-y-1"><p className="font-semibold">{c.question}</p><p className="text-sm text-muted">Current: {c.original}</p><p>Suggested: {c.corrected}</p>
      <div className="flex gap-2"><button className="btn btn-sm" onClick={() => review(c.id, true)}>Approve</button><button className="btn btn-quiet btn-sm" onClick={() => review(c.id, false)}>Reject</button></div></li>)}</ul></section>;
}

export function Schedule() {
  const { user } = useApp();
  const { data, error, reload } = useLoad<Appointment[]>("/appointments", 15000);
  const practice = useLoad<any>("/practice");
  const [tab, setTab] = useState("Upcoming");
  const [share, setShare] = useState<Appointment | null>(null);
  const [video, setVideo] = useState<Appointment | null>(null);
  const [note, setNote] = useState("");
  const [problem, setProblem] = useState("");
  const [cancel, setCancel] = useState<Appointment | null>(null);
  const [reason, setReason] = useState({ category: "", detail: "" });
  const list = data?.filter((a) => tab === "Upcoming" ? a.status === "confirmed" : a.status === "completed" || a.status === "cancelled");
  if (tab === "Upcoming") list?.reverse();
  return (
    <div className="space-y-3">
      <h1>{user!.name}</h1>
      {practice.data && !practice.data.verified && <Note tone="warn">Your profile is waiting for verification. Patients cannot book you until your registration is checked. <a className="underline" href="#/practice">Complete your profile</a>.</Note>}
      <div className="flex gap-2">{["Upcoming", "History"].map((x) => <button key={x} className="chip" aria-pressed={tab === x} onClick={() => setTab(x)}>{x}</button>)}</div>
      {!list ? <Loading error={error} retry={reload} /> : !list.length ? <Empty title={tab === "Upcoming" ? "No upcoming appointments" : "No past consultations"}>Paid bookings appear here.</Empty> :
        <ul className="grid grid-cols-1 gap-3 lg:grid-cols-2 items-start">{list.map((a) => <li key={a.id} className="panel space-y-2">
          <div className="flex justify-between gap-2"><div><p className="font-semibold text-lg">{a.patient_name}</p><p className="text-muted">Speaks {LANGUAGES[a.patient_language]}</p></div><div><Badge status={a.status} /></div></div>
          <p className="font-semibold">{when(a.starts_at)}, {a.mode === "video" ? "video call" : "in person"}</p>
          {a.profile && <PatientSummary p={a.profile} />}
          {a.intake ? <details open={a.status === "confirmed"}><summary className="cursor-pointer font-semibold text-teal min-h-8">Today's symptom report</summary><BilingualReport intake={a.intake} other={user!.language} choose /></details>
            : <div className="bg-mist rounded-lg p-3"><p className="text-sm text-muted">Symptoms reported</p><p className="whitespace-pre-wrap">{a.symptoms || "None given"}</p></div>}
          {a.cancel_reason && <p className="text-alert">Reason given: {a.cancel_reason}</p>}
          {a.status !== "cancelled" && <div className="flex flex-wrap gap-2">
            <a className="btn btn-sm" href={`#/report/${a.id}`}><LuFileText />{a.report_status === "finalized" ? "View report" : a.report_status ? "Continue report" : "Write report"}</a>
            {(a.mode === "video" || a.video_suggested) ? <a className="btn btn-quiet btn-sm" href={`#/call/${a.id}`}><LuVideo />Join call</a> : <button className="btn btn-quiet btn-sm" onClick={() => { setVideo(a); setNote(""); }}><LuVideo />Suggest video</button>}
            <button className="btn btn-quiet btn-sm" onClick={() => setShare(a)}><LuShare2 />Share resource</button>
          </div>}
          {a.status === "confirmed" && !a.report_status && (new Date(a.cancel_until).getTime() > Date.now()
            ? <><button className="text-alert underline min-h-10" onClick={() => { setCancel(a); setReason({ category: "", detail: "" }); setProblem(""); }}>Cancel appointment</button><p className="text-sm text-muted">Cancellation allowed until {when(a.cancel_until)}</p></>
            : <p className="text-sm text-muted">The 12-hour cancellation period ended on {when(a.cancel_until)}.</p>)}
        </li>)}</ul>}
      {problem && <Note tone="bad">{problem}</Note>}
      <Corrections />
      {cancel && <Sheet title={`Cancel ${cancel.patient_name}'s appointment`} onClose={() => setCancel(null)}><form className="space-y-3" onSubmit={(e) => { e.preventDefault(); api(`/appointments/${cancel.id}/cancel`, { body: reason }).then(() => { setCancel(null); setProblem(""); reload(); }).catch((x) => setProblem(x.message)); }}>
        <Field label="Reason"><select className="field" required value={reason.category} onChange={(e) => setReason({ ...reason, category: e.target.value })}><option value="">Choose a reason</option>{["Medical emergency", "Surgery or ward duty", "Doctor is unwell", "Needs another specialist", "Clinic closed"].map((r) => <option key={r}>{r}</option>)}</select></Field>
        <Field label="Explain to the patient" hint="At least three words. The patient sees this."><textarea className="field" required rows={3} value={reason.detail} onChange={(e) => setReason({ ...reason, detail: e.target.value })} /></Field>
        {problem && <Note tone="bad">{problem}</Note>}
        <button className="btn btn-alert w-full">Cancel and refund</button></form></Sheet>}
      {share && <Share patient={{ id: share.patient_id, name: share.patient_name }} onClose={() => setShare(null)} />}
      {video && <Sheet title="Suggest a video consultation" onClose={() => setVideo(null)}><div className="space-y-3"><Field label="Message to patient"><input className="field" value={note} maxLength={300} onChange={(e) => setNote(e.target.value)} placeholder="Why a video call would help" /></Field>
        <button className="btn w-full" onClick={() => api(`/appointments/${video.id}/suggest-video`, { body: { note } }).then(() => { setVideo(null); reload(); }).catch((e) => { setProblem(e.message); setVideo(null); })}>Send suggestion</button></div></Sheet>}
    </div>
  );
}

export function Patients() {
  const { data, error, reload } = useLoad<any[]>("/patients");
  const visits = useLoad<Appointment[]>("/appointments");
  const [share, setShare] = useState<any>(null);
  const [q, setQ] = useState("");
  return <div className="space-y-3"><h1>Patient records</h1>
    <input className="field" type="search" aria-label="Search patients" placeholder="Search by name" value={q} onChange={(e) => setQ(e.target.value)} />
    {!data ? <Loading error={error} retry={reload} /> : !data.length ? <Empty title="No patients yet">Patients appear after a paid booking.</Empty> :
      <ul className="space-y-3">{data.filter((p) => p.name.toLowerCase().includes(q.toLowerCase())).map((p) => <li key={p.id}><details className="panel"><summary className="cursor-pointer"><span className="font-semibold text-lg">{p.name}</span> <span className="text-muted">{p.visits} visit{p.visits > 1 ? "s" : ""}</span></summary>
        <div className="mt-2 space-y-2"><PatientSummary p={p} />{p.phone && <a className="underline block" href={`tel:${p.phone}`}>{p.phone}</a>}
          {p.conditions.map((c: any, i: number) => c.status === "ongoing" && <button key={i} className="chip mr-2" onClick={() => api(`/profiles/${p.id}/condition`, { body: { index: i, status: "recovered" } }).then(reload)}>Mark {c.name} recovered</button>)}
          <details><summary className="cursor-pointer font-semibold text-teal min-h-8">Voice translation log</summary><Logs profile={p.id} /></details></div>
        <ul className="rows">{visits.data?.filter((a) => a.profile_id === p.id && a.status !== "cancelled" && a.status !== "pending_payment").map((a) => <li key={a.id} className="py-2 flex justify-between gap-3"><span>{when(a.starts_at)}<span className="block text-muted text-sm">{a.symptoms}</span></span><a className="underline text-teal shrink-0" href={`#/report/${a.id}`}>Report</a></li>)}</ul>
        <button className="btn btn-quiet btn-sm" onClick={() => setShare({ id: p.patient_id, name: p.name })}><LuShare2 />Share resource</button></details></li>)}</ul>}
    {share && <Share patient={share} onClose={() => setShare(null)} />}
  </div>;
}
