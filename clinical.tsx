// Patient details and symptom reports, shown the same way to patients and doctors.
import { useState } from "react";
import { LuTriangleAlert } from "react-icons/lu";
import { label, LANGUAGE_NAMES, LANGS, reportLines, reportText } from "./health";
import type { Profile } from "./lib";
import { Field, SpeakButton } from "./ui";

const Lines = ({ intake, lang }: { intake: any; lang: string }) => <div lang={lang} className="rounded-xl bg-mist p-3">
  <p className="font-semibold">{label("title", lang)} <span className="text-muted font-normal">({LANGUAGE_NAMES[lang]})</span></p>
  <dl>{reportLines(intake, lang).map(([k, v]) => <div key={k} className="pt-1.5"><dt className="text-sm text-muted">{k}</dt><dd className="whitespace-pre-wrap">{v}</dd></div>)}</dl>
  <SpeakButton text={reportText(intake, lang)} lang={lang} />
</div>;

/** The reader's comfortable language beside English. */
export function BilingualReport({ intake, other, choose }: { intake: any; other: string; choose?: boolean }) {
  const first = (LANGS as readonly string[]).includes(other) ? other : "en";
  const [second, setSecond] = useState(first);
  return <div className="space-y-2">
    {choose && <label className="flex items-center gap-2 text-sm">Second language<select className="chip" value={second} onChange={(e) => setSecond(e.target.value)}>{LANGS.map((l) => <option key={l} value={l}>{LANGUAGE_NAMES[l]}</option>)}</select></label>}
    <div className="grid grid-cols-1 gap-2 sm:grid-cols-2">
      {(choose ? second : first) !== "en" && <Lines intake={intake} lang={choose ? second : first} />}
      <Lines intake={intake} lang="en" />
    </div>
  </div>;
}

export function PatientSummary({ p }: { p: Profile }) {
  const facts = [p.age && `${p.age} years`, p.gender, p.blood_group && `Blood ${p.blood_group}`, p.height, p.weight].filter(Boolean).join(", ");
  const rows: [string, string][] = [["Current ailments", p.ailments.map((a) => a.name).join(", ")], ["Current medicines", p.current_medicines], ["Disabilities", p.disabilities], ["Past illnesses and surgeries", p.past]];
  return <div className="space-y-1.5">
    <p className="text-muted">{facts || "Age and body details not recorded"}</p>
    <p className={`flex items-start gap-2 ${p.allergies ? "text-alert font-semibold" : "text-muted"}`}>{p.allergies && <LuTriangleAlert className="mt-1" />}Allergies: {p.allergies || "none recorded"}</p>
    {p.pregnant && <p className="text-alert font-semibold">Pregnant</p>}
    <dl>{rows.map(([k, v]) => <div key={k}><dt className="inline font-semibold">{k}: </dt><dd className="inline">{v || "none recorded"}</dd></div>)}
      <div><dt className="inline font-semibold">Most recent past visit: </dt><dd className="inline">{p.recent ? `${p.recent.date}, ${p.recent.diagnosis} (${p.recent.doctor}). ${p.recent.medicines.map((m: any) => `${m.name} ${m.dose}`).join(", ")}` : "none recorded"}</dd></div></dl>
  </div>;
}

export const BLANK_DETAILS: any = { gender: "", blood_group: "", height: "", weight: "", conditions: "", disabilities: "", medications: "", allergies: "", past: "", pregnant: false, emergency_contact: "" };
const TEXT: [string, string, string][] = [["height", "Height", "e.g. 165 cm"], ["weight", "Weight", "e.g. 60 kg"], ["disabilities", "Disabilities", "Leave empty if none"], ["medications", "Medicines taken now", "Name and strength"], ["allergies", "Medicine allergies", "e.g. Penicillin"], ["past", "Past illnesses and surgeries", ""], ["emergency_contact", "Emergency contact number", ""]];

/** Health detail inputs used at sign up and in Patient details. */
export function DetailFields({ value: f, onChange, conditionsBox }: { value: any; onChange: (v: any) => void; conditionsBox?: boolean }) {
  const set = (k: string, v: any) => onChange({ ...f, [k]: v });
  return <>
    <div className="grid grid-cols-2 gap-2">
      <Field label="Gender"><select className="field" value={f.gender} onChange={(e) => set("gender", e.target.value)}><option value="">Choose</option>{["Female", "Male", "Other"].map((x) => <option key={x}>{x}</option>)}</select></Field>
      <Field label="Blood group"><select className="field" value={f.blood_group} onChange={(e) => set("blood_group", e.target.value)}><option value="">Not known</option>{["A+", "A-", "B+", "B-", "AB+", "AB-", "O+", "O-"].map((x) => <option key={x}>{x}</option>)}</select></Field>
    </div>
    {conditionsBox && <Field label="Ongoing health conditions" hint="Separate with commas, e.g. Diabetes, Asthma"><input className="field" value={f.conditions} onChange={(e) => set("conditions", e.target.value)} /></Field>}
    {TEXT.map(([k, name, hint]) => <Field key={k} label={name}><input className="field" placeholder={hint} value={f[k] || ""} onChange={(e) => set(k, e.target.value)} /></Field>)}
    {f.gender === "Female" && <label className="flex gap-3 min-h-10 items-center"><input type="checkbox" className="w-5 h-5 accent-teal" checked={!!f.pregnant} onChange={(e) => set("pregnant", e.target.checked)} />Currently pregnant</label>}
  </>;
}
