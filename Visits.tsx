// Appointments for patients, and the finalised medical report.
import { useState } from "react";
import { LuDownload, LuFileText, LuLock, LuPlay, LuPrinter, LuVideo } from "react-icons/lu";
import { api, go, useLoad, when, type Appointment } from "../lib";
import { BilingualReport } from "../clinical";
import { Confirm, Empty, Feedback, Loading, Note, PaySheet, SpeakButton, Stars, useT } from "../ui";

const STATUS = { pending_payment: ["Waiting for payment", "bg-marigold-soft"], confirmed: ["Confirmed", "bg-teal-soft text-teal"], completed: ["Completed", "bg-mist"], cancelled: ["Cancelled", "bg-alert-soft text-alert"] };
export const Badge = ({ status }: { status: Appointment["status"] }) => <span className={`inline-block rounded-md px-2 py-0.5 text-sm font-semibold ${STATUS[status][1]}`}>{STATUS[status][0]}</span>;

export function Visits() {
  const t = useT();
  const { data, error, reload } = useLoad<Appointment[]>("/appointments", 20000);
  const [tab, setTab] = useState("Upcoming");
  const [pay, setPay] = useState<{ a: Appointment; purpose: "consultation" | "report" } | null>(null);
  const [problem, setProblem] = useState("");
  const [cancelling, setCancelling] = useState<number | null>(null);
  const upcoming = (a: Appointment) => a.status === "confirmed" || a.status === "pending_payment";
  const list = data?.filter((a) => upcoming(a) === (tab === "Upcoming"));
  if (tab === "Upcoming") list?.reverse();
  return (
    <div className="space-y-3">
      <h1>{t("Visits")}</h1>
      <div className="flex gap-2">{["Upcoming", "History"].map((x) => <button key={x} className="chip" aria-pressed={tab === x} onClick={() => setTab(x)}>{t(x)}</button>)}</div>
      {problem && <Note tone="bad">{problem}</Note>}
      {!list ? <Loading error={error} retry={reload} /> : !list.length ? <Empty title={tab === "Upcoming" ? "No upcoming visits" : "No past visits"}><a className="btn mt-3" href="#/doctors">{t("Book a doctor")}</a></Empty> :
        <ul className="grid grid-cols-1 gap-3 md:grid-cols-2 items-start">{list.map((a) => <li key={a.id} className="panel space-y-2">
          <div className="flex justify-between gap-2"><div><p className="font-semibold text-lg">{a.doctor_name}</p><p className="text-muted">{a.specialty}, for {a.patient_name}</p></div><div><Badge status={a.status} /></div></div>
          <p className="font-semibold">{when(a.starts_at)}, {a.mode === "video" ? "video call" : a.hospital}</p>
          {a.symptoms && <details><summary className="cursor-pointer min-h-8 text-teal font-semibold">Symptom report</summary>{a.intake ? <BilingualReport intake={a.intake} other={a.intake.lang} /> : <p>{a.symptoms}</p>}</details>}
          {a.cancel_reason && <Note tone="bad">Cancelled by the doctor. {a.cancel_reason}. Any fee paid is refunded.</Note>}
          {a.video_suggested && <Note>Your doctor suggested a video call{a.video_note ? `: ${a.video_note}` : "."}</Note>}
          {a.status === "pending_payment" && <p className="text-sm">Your time is held until {when(a.hold_expires_at!)}.</p>}
          <div className="flex flex-wrap gap-2">
            {a.status === "pending_payment" && <button className="btn btn-sm" onClick={() => setPay({ a, purpose: "consultation" })}>Pay ₹{a.fee}</button>}
            {(a.status === "confirmed" || a.video_suggested) && a.status !== "cancelled" && (a.mode === "video" || a.video_suggested) && <a className="btn btn-sm" href={`#/call/${a.id}`}><LuVideo />Join call</a>}
            {a.report_status === "finalized" && (a.report_paid ? <a className="btn btn-sm" href={`#/report/${a.id}`}><LuFileText />View report</a>
              : <button className="btn btn-sm" onClick={() => setPay({ a, purpose: "report" })}><LuLock />Unlock report ₹{a.report_fee}</button>)}
            {upcoming(a) && <button className="btn btn-quiet btn-sm" onClick={() => setCancelling(a.id)}>Cancel appointment</button>}
            {!upcoming(a) && <a className="btn btn-quiet btn-sm" href={`#/doctors/${a.doctor_id}`}>Book again</a>}
          </div>
          {a.status === "completed" && <div><p className="text-sm text-muted">{a.my_rating ? "Your rating" : "Rate this doctor"}</p>
            <Stars value={a.my_rating || 0} onChange={(stars) => api(`/appointments/${a.id}/rating`, { body: { stars } }).then(reload).catch((e) => setProblem(e.message))} /></div>}
        </li>)}</ul>}
      <Feedback module="consultation" />
      {cancelling && <Confirm title="Cancel this appointment? A paid fee is refunded." yes="Yes, cancel it" onClose={() => setCancelling(null)} onYes={() => api(`/appointments/${cancelling}/cancel`, { method: "POST" }).then(reload).catch((e) => setProblem(e.message))} />}
      {pay && <PaySheet appointmentId={pay.a.id} purpose={pay.purpose} amount={pay.purpose === "report" ? pay.a.report_fee : pay.a.fee} onClose={() => { setPay(null); reload(); }}
        onPaid={() => { const { a, purpose } = pay; setPay(null); reload(); if (purpose === "report") go(`/report/${a.id}`); }} />}
    </div>
  );
}

export function Report({ id }: { id: number }) {
  const { data: r, error, reload } = useLoad<any>(`/reports/${id}`);
  const [paying, setPaying] = useState(false);
  if (!r) return <Loading error={error} retry={reload} />;
  if (r.locked) return (
    <div className="max-w-lg mx-auto space-y-4">
      <h1>Your report is ready</h1>
      <div className="panel space-y-2"><p className="font-semibold">{r.doctor_name}, {r.specialty}</p><p>Visit on {when(r.visit)}</p>
        <p className="text-muted">Contains the diagnosis, prescription and follow-up advice approved by your doctor.</p>
        <button className="btn w-full" onClick={() => setPaying(true)}><LuLock />Unlock report ₹{r.report_fee}</button></div>
      <Note tone="warn">If you feel seriously unwell, do not wait for the report. Call <a className="underline" href="tel:108">108</a>.</Note>
      {paying && <PaySheet appointmentId={id} purpose="report" amount={r.report_fee} onClose={() => setPaying(false)} onPaid={() => { setPaying(false); reload(); }} />}
    </div>);
  const c = r.content;
  const sections = [["Medical conditions", c.conditions], ["Diagnosis", c.diagnosis], ["Advice", c.advice], ["Pharmacy", c.pharmacy], ["Follow-up", c.follow_up]];
  const spoken = [...sections.slice(0, 2).map(([a, b]) => `${a}. ${b}`), ...c.medicines.map((m: any) => `${m.name}, ${m.dose}, ${m.frequency}, for ${m.duration}. ${m.instructions}.`), ...sections.slice(2).map(([a, b]) => `${a}. ${b}`)].join("\n");
  const download = () => {
    const html = `<!doctype html><meta charset="utf-8"><title>Medical report</title><body style="font:16px/1.5 sans-serif;max-width:720px;margin:24px auto;padding:0 16px">${document.getElementById("report")!.innerHTML}</body>`;
    const link = Object.assign(document.createElement("a"), { href: URL.createObjectURL(new Blob([html], { type: "text/html" })), download: `nlpulse-report-${id}.html` });
    link.click(); URL.revokeObjectURL(link.href);
  };
  return (
    <div className="max-w-2xl mx-auto space-y-3">
      <div className="flex flex-wrap gap-2 no-print">
        <button className="btn btn-sm" onClick={() => window.print()}><LuPrinter />Print or save PDF</button>
        <button className="btn btn-quiet btn-sm" onClick={download}><LuDownload />Download</button>
        <SpeakButton text={spoken} lang="en" />
      </div>
      <article id="report" className="panel space-y-4">
        <header><h1>Medical report</h1><p><strong>{r.patient_name}</strong>, visit on {when(r.visit)}</p>
          <p>{r.doctor_name}, {r.qualifications}. Registration {r.registration_no}</p><p>Finalised by the doctor on {when(r.finalized_at)}</p></header>
        {sections.slice(0, 2).map(([h, v]) => v && <section key={h}><h2>{h}</h2><p className="whitespace-pre-wrap">{v}</p></section>)}
        {!!c.medicines.length && <section><h2>Prescription</h2><ul className="rows">{c.medicines.map((m: any, i: number) => <li key={i} className="py-2"><strong>{m.name} {m.dose}</strong><div>{m.frequency}, for {m.duration}</div><div className="text-muted">{m.instructions}</div></li>)}</ul></section>}
        {sections.slice(2).map(([h, v]) => v && <section key={h}><h2>{h}</h2><p className="whitespace-pre-wrap">{v}</p></section>)}
        <p className="text-sm text-muted">Payment reference {r.receipt.reference}. Check the medicine name and dose with your pharmacist, and tell them about your allergies.</p>
      </article>
      {!!r.recommendations.length && <section className="panel no-print"><h2>Recommended by your doctor</h2><ul className="rows">{r.recommendations.map((v: any, i: number) => <li key={i}><a className="flex gap-3 py-3" target="_blank" rel="noreferrer" href={v.url}><LuPlay className="mt-1 text-teal" /><span>{v.title}<span className="block text-muted text-sm">{v.note}</span></span></a></li>)}</ul></section>}
      <Feedback module="consultation" />
    </div>
  );
}
