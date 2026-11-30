// Patient details: family profiles, health record, history that updates from doctor reports, and translation logs.
import { useEffect, useState } from "react";
import { api, go, LANGUAGES, useLoad, when, type Profile } from "../lib";
import { BLANK_DETAILS, DetailFields } from "../clinical";
import { Field, Loading, Note, useApp } from "../ui";

export function Logs({ profile }: { profile: number }) {
  const { data } = useLoad<any[]>(`/logs?profile=${profile}`, 15000);
  if (!data?.length) return <p className="text-muted">No saved voice exchanges yet.</p>;
  return <ul className="rows">{data.map((l) => <li key={l.id} className="py-2"><p className="text-sm text-muted">{when(l.at)}, {l.who === "doctor" ? "Doctor" : "Patient"}, {LANGUAGES[l.from]} to {LANGUAGES[l.to]}{l.confirmed ? ", confirmed by speaker" : ""}</p>
    <p lang={l.from}>{l.text}</p><p lang={l.to} className="font-semibold">{l.translation || "Not translated"}</p>{l.source && <p className="text-sm text-muted">{l.source}</p>}</li>)}</ul>;
}

const RELATIONS = ["Self", "Mother", "Father", "Spouse", "Son", "Daughter", "Grandparent", "Other"];

export function Details({ adding }: { adding: boolean }) {
  const { setProfile } = useApp();
  const { data, error, reload } = useLoad<{ active: number; profiles: Profile[] }>("/profiles");
  const [form, setForm] = useState<any>(null);
  const [message, setMessage] = useState("");
  const p = data?.profiles.find((x) => x.id === data.active);
  useEffect(() => {
    setMessage("");
    if (adding) setForm({ ...BLANK_DETAILS, conditions: [], name: "", relation: "Mother", birth_year: "" });
    else if (p) setForm({ ...p, birth_year: p.birth_year || "" });
  }, [adding, p?.id]);
  if (!data || !form) return <Loading error={error} retry={reload} />;
  const choose = async (id: number) => { await api(`/profiles/${id}/activate`, { method: "POST" }); setProfile(data.profiles.find((x) => x.id === id)!.name); go("/details"); reload(); };
  const added = form.newCondition?.trim();
  const save = () => {
    const conditions = added ? [...form.conditions, { name: added, status: "ongoing", since: new Date().toISOString().slice(0, 10), source: "Told by patient" }] : form.conditions;
    const body = { ...form, conditions, birth_year: Number(form.birth_year) || null };
    api(adding ? "/profiles" : `/profiles/${p!.id}`, { method: adding ? "POST" : "PUT", body }).then((saved) => { setProfile(saved.name); setForm({ ...saved, birth_year: saved.birth_year || "" }); setMessage("Saved."); reload(); if (adding) go("/details"); }).catch((e) => setMessage(e.message));
  };
  return (
    <div className="max-w-2xl mx-auto space-y-3">
      <h1>Patient details</h1>
      <div className="flex flex-wrap gap-2">{data.profiles.map((x) => <button key={x.id} className="chip" aria-pressed={!adding && x.id === data.active} onClick={() => choose(x.id)}>{x.name}</button>)}<button className="chip" aria-pressed={adding} onClick={() => go("/details/new")}>Add family member</button></div>
      {!adding && p && <>
        <section className="panel space-y-2"><h2>Current ailments</h2>
          {!p.ailments.length ? <p className="text-muted">None recorded.</p> : <ul className="rows">{p.conditions.map((c, i) => c.status === "ongoing" && <li key={i} className="py-2 flex justify-between gap-3 items-center"><span><span className="font-semibold">{c.name}</span><span className="block text-sm text-muted">Since {c.since}, {c.source}</span></span>
            <button className="btn btn-quiet btn-sm" onClick={() => api(`/profiles/${p.id}`, { method: "PUT", body: { name: p.name, conditions: p.conditions.map((x, n) => (n === i ? { ...x, status: "recovered" } : x)) } }).then((s) => { setForm({ ...s, birth_year: s.birth_year || "" }); reload(); })}>Mark recovered</button></li>)}</ul>}
          <p><strong>Medicines now:</strong> {p.current_medicines || "none recorded"}</p></section>
        <section className="panel space-y-2"><h2>History</h2>
          {!p.history.length && !p.conditions.some((c) => c.status !== "ongoing") && !p.past ? <p className="text-muted">Finalised doctor reports are added here automatically.</p> : <ul className="rows">
            {[...p.history].reverse().map((h, i) => <li key={i} className="py-2"><p className="font-semibold">{h.diagnosis}</p><p className="text-sm text-muted">{h.date}, {h.doctor}</p>{h.medicines.map((m: any) => <p key={m.name}>{m.name} {m.dose}{m.until ? `, until ${m.until}` : ""}</p>)}</li>)}
            {p.conditions.filter((c) => c.status !== "ongoing").map((c) => <li key={c.name} className="py-2">{c.name}, recovered</li>)}
            {p.past && <li className="py-2">{p.past}</li>}</ul>}</section>
      </>}
      <form className="panel space-y-3" onSubmit={(e) => { e.preventDefault(); save(); }}>
        <h2>{adding ? "New family member" : "Edit details"}</h2>
        <Field label="Full name"><input className="field" required value={form.name} onChange={(e) => setForm({ ...form, name: e.target.value })} /></Field>
        <div className="grid grid-cols-2 gap-2"><Field label="Relation"><select className="field" value={form.relation} onChange={(e) => setForm({ ...form, relation: e.target.value })}>{RELATIONS.map((r) => <option key={r}>{r}</option>)}</select></Field>
          <Field label="Year of birth"><input className="field" required inputMode="numeric" pattern="(19|20)\d{2}" value={form.birth_year} onChange={(e) => setForm({ ...form, birth_year: e.target.value })} /></Field></div>
        <Field label="Add a health condition"><input className="field" value={form.newCondition || ""} onChange={(e) => setForm({ ...form, newCondition: e.target.value })} /></Field>
        <DetailFields value={form} onChange={setForm} />
        <button className="btn w-full">Save details</button>{message && <Note>{message}</Note>}
      </form>
      {!adding && p && <section className="panel"><h2>Voice translation log</h2><Logs profile={p.id} /></section>}
    </div>
  );
}
