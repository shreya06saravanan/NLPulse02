// The doctor's public profile, fees, weekly availability and the video library.
import { useEffect, useState } from "react";
import { LuBadgeCheck } from "react-icons/lu";
import { api, LANGUAGES, SPECIALTIES, useLoad } from "../lib";
import { Field, Loading, Note } from "../ui";

const DAYS = ["Monday", "Tuesday", "Wednesday", "Thursday", "Friday", "Saturday", "Sunday"];
const toTime = (m: number) => `${String(Math.floor(m / 60)).padStart(2, "0")}:${String(m % 60).padStart(2, "0")}`;
const toMinutes = (t: string) => Number(t.slice(0, 2)) * 60 + Number(t.slice(3, 5));

function AddVideo() {
  const [form, setForm] = useState({ topic: "", title: "", url: "", source: "" });
  const [message, setMessage] = useState("");
  return <form className="panel space-y-3" onSubmit={(e) => { e.preventDefault(); api("/videos", { body: form }).then(() => { setMessage("Added to the library."); setForm({ topic: "", title: "", url: "", source: "" }); }).catch((x) => setMessage(x.message)); }}>
    <h2>Add a trusted video</h2><p className="text-muted">Add YouTube videos from hospitals and health bodies you have checked yourself.</p>
    {([["topic", "Topic, e.g. diabetes"], ["title", "Video title"], ["url", "YouTube link"], ["source", "Publisher, e.g. hospital name"]] as const).map(([k, label]) => <Field key={k} label={label}><input className="field" required value={form[k]} onChange={(e) => setForm({ ...form, [k]: e.target.value })} /></Field>)}
    <button className="btn">Add video</button>{message && <p role="status">{message}</p>}
  </form>;
}

export function Practice() {
  const { data, error, reload } = useLoad<any>("/practice");
  const [f, setF] = useState<any>(null);
  const [message, setMessage] = useState("");
  useEffect(() => { if (data) setF(data); }, [data]);
  if (!f) return <Loading error={error} retry={reload} />;
  const set = (change: any) => { setF({ ...f, ...change }); setMessage(""); };
  const day = (n: number) => f.availability.find((a: any) => a.weekday === n);
  const setDay = (n: number, value: any) => set({ availability: [...f.availability.filter((a: any) => a.weekday !== n), ...(value ? [value] : [])] });
  const number = (k: string, label: string) => <Field label={label}><input className="field" type="number" min={0} value={f[k]} onChange={(e) => set({ [k]: Number(e.target.value) })} /></Field>;
  const text = (k: string, label: string) => <Field label={label}><input className="field" value={f[k]} onChange={(e) => set({ [k]: e.target.value })} /></Field>;
  return (
    <div className="max-w-2xl mx-auto space-y-3">
      <h1>Professional profile</h1>
      {data.verified ? <p className="flex items-center gap-2 text-teal font-semibold"><LuBadgeCheck />Verified, registration {data.registration_no}</p> : <Note tone="warn">Verification pending for registration {data.registration_no}.</Note>}
      <form className="space-y-3" onSubmit={(e) => { e.preventDefault(); api("/practice", { method: "PUT", body: f }).then(() => { setMessage("Profile saved."); reload(); }).catch((x) => setMessage(x.message)); }}>
        <section className="panel space-y-3">
          <Field label="Specialty"><select className="field" value={f.specialty} onChange={(e) => set({ specialty: e.target.value })}>{SPECIALTIES.map((s) => <option key={s}>{s}</option>)}</select></Field>
          {text("qualifications", "Degrees and qualifications")}
          <p className="text-sm text-muted">Changing specialty or qualifications sends your profile for verification again.</p>
          {number("experience_years", "Years of experience")}{text("achievements", "Professional achievements")}{text("hospital", "Hospital or clinic")}{text("city", "City")}
          <div className="grid grid-cols-2 gap-3">{number("fee", "Consultation fee (₹)")}{number("report_fee", "Report fee (₹)")}</div>
          <div><p className="font-semibold mb-1">Languages you speak</p><div className="flex flex-wrap gap-2">{Object.entries(LANGUAGES).map(([c, n]) => <button type="button" key={c} className="chip" aria-pressed={f.languages.includes(c)} onClick={() => set({ languages: f.languages.includes(c) ? f.languages.filter((x: string) => x !== c) : [...f.languages, c] })}>{n}</button>)}</div></div>
        </section>
        <section className="panel space-y-2"><h2>Weekly availability</h2>
          <label className="flex gap-3 min-h-10 items-center"><input type="checkbox" className="w-5 h-5 accent-teal" checked={f.accepting} onChange={(e) => set({ accepting: e.target.checked })} />Accepting new bookings</label>
          {DAYS.map((name, n) => <div key={name} className="flex flex-wrap items-center gap-2 py-1">
            <label className="flex items-center gap-2 w-32"><input type="checkbox" className="w-5 h-5 accent-teal" checked={!!day(n)} onChange={(e) => setDay(n, e.target.checked ? { weekday: n, start_min: 600, end_min: 1020, slot_minutes: 30 } : null)} />{name}</label>
            {day(n) && <div className="flex items-center gap-2">{(["start_min", "end_min"] as const).map((k) => <input key={k} type="time" className="field !w-32" aria-label={`${name} ${k === "start_min" ? "from" : "to"}`} value={toTime(day(n)[k])} onChange={(e) => e.target.value && setDay(n, { ...day(n), [k]: toMinutes(e.target.value) })} />)}</div>}
          </div>)}
        </section>
        {message && <Note>{message}</Note>}
        <button className="btn w-full">Save profile</button>
      </form>
      {data.verified && <AddVideo />}
    </div>
  );
}
