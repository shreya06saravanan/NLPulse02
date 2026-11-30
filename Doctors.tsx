// Discover, compare and book doctors.
import { useEffect, useState } from "react";
import { BilingualReport } from "../clinical";
import { ask, cancelFlow, flow, say, say1, yesNo } from "../voice";
import { numberIn, reportText } from "../health";
import { LuBadgeCheck, LuHeart, LuHeartPulse, LuStar } from "react-icons/lu";
import { api, clock, go, handoff, istDate, LANGUAGES, SPECIALTIES, useLoad, type Doctor } from "../lib";
import { Empty, Loading, Note, PaySheet, Sheet, useApp, useT, useVoice } from "../ui";

const Rating = ({ d }: { d: Doctor }) => <span className="inline-flex items-center gap-1"><LuStar className="fill-marigold text-marigold" />{d.rating ? <>{d.rating} <span className="text-muted">({d.rating_count})</span></> : <span className="text-muted">New</span>}</span>;
export const Initials = ({ name }: { name: string }) => <span aria-hidden className="grid place-items-center w-14 h-14 shrink-0 rounded-2xl bg-teal-soft text-teal text-xl font-bold">{name.replace(/^Dr\.?\s*/, "").split(" ").map((w) => w[0]).slice(0, 2).join("")}</span>;

export function Doctors() {
  const t = useT();
  const { data, error, reload } = useLoad<Doctor[]>("/doctors");
  const [q, setQ] = useState("");
  const [specialty, setSpecialty] = useState("");
  const [language, setLanguage] = useState("");
  const [tab, setTab] = useState("All");
  const [picked, setPicked] = useState<number[]>([]);
  const [comparing, setComparing] = useState(false);

  const shown = data?.filter((d) => (!specialty || d.specialty === specialty) && (!language || d.languages.includes(language))
    && (tab !== "Favourites" || d.favourite) && (tab !== "Visited" || d.visits)
    && `${d.name} ${d.specialty} ${d.hospital} ${d.city}`.toLowerCase().includes(q.toLowerCase()))
    .sort((a, b) => (tab === "Visited" ? b.visits! - a.visits! : 0));
  const compared = data?.filter((d) => picked.includes(d.id)) || [];
  const rows: [string, (d: Doctor) => any][] = [["Specialty", (d) => d.specialty], ["Qualifications", (d) => d.qualifications], ["Experience", (d) => `${d.experience_years} years`],
    ["Fee", (d) => `₹${d.fee}`], ["Rating", (d) => <Rating d={d} />], ["Languages", (d) => d.languages.map((l) => LANGUAGES[l]).join(", ")], ["Hospital", (d) => d.hospital]];

  return (
    <div className="space-y-3">
      <h1>{t("Doctors")}</h1>
      <a href="#/guide/symptoms" className="flex items-center gap-3 rounded-2xl bg-marigold-soft p-4 font-semibold"><LuHeartPulse size={24} />Not sure whom to see? Describe your symptoms</a>
      <input className="field" type="search" aria-label="Search doctors" placeholder="Search name, specialty or hospital" value={q} onChange={(e) => setQ(e.target.value)} />
      <div className="grid grid-cols-2 gap-2">
        <select className="field" aria-label="Specialty" value={specialty} onChange={(e) => setSpecialty(e.target.value)}><option value="">All specialties</option>{SPECIALTIES.map((s) => <option key={s}>{s}</option>)}</select>
        <select className="field" aria-label="Doctor speaks" value={language} onChange={(e) => setLanguage(e.target.value)}><option value="">Any language</option>{Object.entries(LANGUAGES).map(([c, n]) => <option key={c} value={c}>{n}</option>)}</select>
      </div>
      <div className="flex gap-2">{["All", "Favourites", "Visited"].map((x) => <button key={x} className="chip" aria-pressed={tab === x} onClick={() => setTab(x)}>{x}</button>)}</div>
      {!data ? <Loading error={error} retry={reload} /> : !shown!.length ? <Empty title="No doctors match">{tab === "All" ? "Clear a filter to see more." : "Doctors you save or visit appear here."}</Empty> :
        <ul className="grid grid-cols-1 gap-3 md:grid-cols-2">{shown!.map((d) => <li key={d.id} className="panel">
          <div className="flex gap-3">
            <Initials name={d.name} />
            <div className="flex-1 min-w-0"><a href={`#/doctors/${d.id}`} className="font-semibold text-lg">{d.name}</a>
              <p className="text-muted">{d.specialty}, {d.experience_years} years</p>
              <p className="flex gap-4"><Rating d={d} /><span className="font-semibold">₹{d.fee}</span></p></div>
            <button aria-label={d.favourite ? "Remove from favourites" : "Add to favourites"} aria-pressed={d.favourite} className="self-start p-2 -m-1" onClick={() => api(`/doctors/${d.id}/favourite`, { method: "POST" }).then(reload).catch((e) => alert(e.message))}>
              <LuHeart size={24} className={d.favourite ? "fill-alert text-alert" : "text-muted"} /></button>
          </div>
          <div className="flex items-center justify-between mt-3">
            <label className="flex items-center gap-2 min-h-10"><input type="checkbox" className="w-5 h-5 accent-teal" checked={picked.includes(d.id)} disabled={picked.length >= 3 && !picked.includes(d.id)}
              onChange={() => setPicked(picked.includes(d.id) ? picked.filter((x) => x !== d.id) : [...picked, d.id])} />Compare</label>
            <a className="btn btn-sm" href={`#/doctors/${d.id}`}>{d.accepting ? t("Book visit") : "View profile"}</a>
          </div></li>)}</ul>}
      {picked.length > 1 && <button className="btn !bg-ink fixed bottom-24 md:bottom-6 right-4 z-30 shadow-lg" onClick={() => setComparing(true)}>Compare {picked.length} doctors</button>}
      {comparing && <Sheet title="Compare doctors" onClose={() => setComparing(false)}>
        <div className="overflow-x-auto panel"><table className="w-full text-left text-[.95rem]"><thead><tr><th />{compared.map((d) => <th key={d.id} className="p-2 min-w-32 align-top"><a className="underline" href={`#/doctors/${d.id}`} onClick={() => setComparing(false)}>{d.name}</a></th>)}</tr></thead>
          <tbody>{rows.map(([label, get]) => <tr key={label} className="border-t border-line"><th className="py-2 pr-2 align-top font-semibold">{label}</th>{compared.map((d) => <td key={d.id} className="p-2 align-top">{get(d)}</td>)}</tr>)}</tbody></table></div>
      </Sheet>}
    </div>
  );
}

export function DoctorProfile({ id }: { id: number }) {
  const t = useT();
  const { data: d, error, reload } = useLoad<Doctor>(`/doctors/${id}`);
  const [offset, setOffset] = useState(1);
  const day = istDate(offset);
  const free = useLoad<{ slots: string[]; reason: string }>(`/doctors/${id}/slots?day=${day}`);
  const [slot, setSlot] = useState("");
  const [mode, setMode] = useState("in_person");
  const [intake] = useState<any>(() => handoff.intake);
  const [symptoms] = useState(handoff.summary || "");
  const { lang } = useApp();
  const voice = useVoice();
  const profiles = useLoad<any>("/profiles");
  const person = profiles.data?.profiles.find((p: any) => p.id === profiles.data.active);
  const [consent, setConsent] = useState(false);
  const [held, setHeld] = useState<number | null>(null);
  const [problem, setProblem] = useState("");
  const [busy, setBusy] = useState(false);
  // Spoken booking: choose a time, agree to share, pay.
  const ready = voice.on && !!intake && !!d && !!free.data;
  useEffect(() => {
    if (!ready || held) return;
    if (!free.data!.slots.length) { if (offset < 6) setOffset(offset + 1); return; }
    let started = false;
    const timer = setTimeout(() => { started = true; flow(async () => {
      const slots = free.data!.slots.slice(0, 5);
      const answer = await ask(`${d!.name}. ${slots.map((s, i) => `${i + 1}: ${clock(s)}`).join(", ")}. ${say1("time", lang)}`, lang);
      const chosen = slots[(numberIn(answer) || 0) - 1];
      if (!chosen) return;
      setSlot(chosen);
      if (yesNo(await ask(say1("share", lang), lang)) !== true) return;
      setConsent(true);
      const a = await api("/appointments", { body: { doctor_id: id, starts_at: chosen, mode, symptoms, intake, consent: true } });
      if (yesNo(await ask(`${d!.fee} rupees. ${say1("pay", lang)}`, lang)) !== true) { setHeld(a.id); return; }
      await api("/payments", { body: { appointment_id: a.id, purpose: "consultation", method: "upi", account: "success@sandbox", idempotency_key: `voice-${a.id}-${Date.now()}` } });
      handoff.intake = handoff.summary = handoff.doctor = undefined;
      await say(say1("booked", lang), lang); go("/visits");
    }); }, 900);
    return () => { clearTimeout(timer); if (started && !location.hash.startsWith("#/visits")) cancelFlow(); };
  }, [ready, day, free.data?.slots[0]]);
  if (!d) return <Loading error={error} retry={reload} />;

  const book = async () => {
    setBusy(true); setProblem("");
    try { const a = await api("/appointments", { body: { doctor_id: id, starts_at: slot, mode, symptoms, intake, consent } }); handoff.summary = handoff.intake = handoff.doctor = undefined; setHeld(a.id); }
    catch (e: any) { setProblem(e.message); free.reload(); setSlot(""); }
    setBusy(false);
  };
  return (
    <div className="grid grid-cols-1 gap-4 md:grid-cols-2 items-start">
      <section className="panel space-y-3">
        <div className="flex gap-3 items-center"><Initials name={d.name} /><div><h1 className="!text-2xl">{d.name}</h1><p className="text-muted">{d.specialty}</p></div></div>
        {d.verified ? <p className="flex items-center gap-2 text-teal font-semibold"><LuBadgeCheck />Verified profile, registration {d.registration_no}</p> : <Note tone="warn">Credentials not yet verified.</Note>}
        <dl className="rows">{[["Qualifications", d.qualifications], ["Experience", `${d.experience_years} years`], ["Achievements", d.achievements], ["Speaks", d.languages.map((l) => LANGUAGES[l]).join(", ")], ["Hospital", `${d.hospital}, ${d.city}`], ["Consultation fee", `₹${d.fee}`], ["Final report fee", `₹${d.report_fee}, paid after the visit`]].map(([k, v]) => v && <div key={k} className="py-2"><dt className="text-sm text-muted">{k}</dt><dd>{v}</dd></div>)}</dl>
        <p><Rating d={d} /> patient rating</p>
        {d.reviews?.map((r, i) => <blockquote key={i} className="border-l-4 border-marigold pl-3">{r.comment} <span className="text-muted">({r.stars}/5)</span></blockquote>)}
      </section>
      <section className="panel space-y-4">
        <h2>{t("Book visit")}</h2>
        {!d.accepting || !d.verified ? <Note tone="warn">This doctor is not taking bookings right now. <a className="underline" href="#/doctors">Choose another doctor</a>.</Note> : <>
          <div className="flex gap-2 overflow-x-auto pb-1">{[0, 1, 2, 3, 4, 5, 6].map((n) => { const date = new Date(istDate(n) + "T12:00:00"); return <button key={n} className="chip flex-col shrink-0 !rounded-xl min-w-16" aria-pressed={offset === n} onClick={() => { setOffset(n); setSlot(""); }}><span className="text-sm">{n === 0 ? "Today" : date.toLocaleDateString("en-IN", { weekday: "short" })}</span><span className="font-bold text-lg">{date.getDate()}</span></button>; })}</div>
          {!free.data ? <Loading error={free.error} retry={free.reload} /> : !free.data.slots.length ? <Note tone="warn">{free.data.reason} Try another date, or <a className="underline" href="#/doctors">another doctor</a>.</Note> :
            <div className="grid grid-cols-3 sm:grid-cols-4 gap-2 max-h-48 overflow-y-auto">{free.data.slots.map((s) => <button key={s} className="chip justify-center" aria-pressed={slot === s} onClick={() => setSlot(s)}>{clock(s)}</button>)}</div>}
          <div className="flex gap-2">{[["in_person", "In person"], ["video", "Video call"]].map(([v, l]) => <button key={v} className="chip" aria-pressed={mode === v} onClick={() => setMode(v)}>{l}</button>)}</div>
          {person && <p>Booking for <strong>{person.name}</strong>. <button type="button" className="underline min-h-10" onClick={() => window.dispatchEvent(new Event("who-today"))}>Change person</button></p>}
          {intake ? <><BilingualReport intake={intake} other={intake.lang} /><button className="btn btn-quiet btn-sm" onClick={() => { handoff.doctor = id; handoff.narrative = intake.words.join(". "); go("/intake"); }}>Change report</button></>
            : <button className="btn btn-quiet w-full !min-h-14" onClick={() => { handoff.doctor = id; go("/intake"); }}>First, create your symptom report by voice or typing</button>}
          <label className="flex gap-3"><input type="checkbox" className="w-5 h-5 mt-1 shrink-0 accent-teal" checked={consent} onChange={(e) => setConsent(e.target.checked)} />I agree to share this report and the patient details (age, gender, conditions, disabilities, medicines and allergies) with this doctor.</label>
          {problem && <Note tone="bad">{problem}</Note>}
          <button className="btn w-full" disabled={!slot || !consent || !intake || busy} onClick={book}>{busy ? "Holding your time…" : `Continue to pay ₹${d.fee}`}</button>
        </>}
      </section>
      {held && <PaySheet appointmentId={held} purpose="consultation" amount={d.fee} onClose={() => go("/visits")} onPaid={() => go("/visits")} />}
    </div>
  );
}
