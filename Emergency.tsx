// Works without signing in. Phone numbers are always on screen, even if location or the map service fails.
import { useEffect, useState } from "react";
import { LuAmbulance, LuHospital, LuLocateFixed, LuMic, LuNavigation, LuPhone, LuSquare } from "react-icons/lu";
import { api, handoff } from "../lib";
import { Feedback, Note, useApp, useT, Wave } from "../ui";
import { useListen } from "../speech";

type Place = { name: string; lat: number; lng: number; phone: string; kind: string; emergency_dept: boolean; km: number };

export function Emergency() {
  const { lang } = useApp();
  const t = useT();
  const voice = useListen();
  const [said, setSaid] = useState(handoff.emergency || "");
  const [spot, setSpot] = useState<{ lat: number; lng: number } | null>(null);
  const [places, setPlaces] = useState<Place[] | null>(null);
  const [status, setStatus] = useState("");

  const search = (lat: number, lng: number) => {
    setStatus("Searching nearby…");
    api(`/emergency/nearby?lat=${lat}&lng=${lng}`).then((r) => { setPlaces(r.places); setStatus(r.places.length ? "" : "No mapped hospital within 20 km. Call 108."); })
      .catch((e) => setStatus(e.message));
  };
  const locate = (transcript = said) => {
    if (!navigator.geolocation) { setStatus("This device cannot share its location. Call 108 and describe where you are."); return; }
    setStatus("Finding your location…");
    navigator.geolocation.getCurrentPosition(({ coords }) => {
      const here = { lat: coords.latitude, lng: coords.longitude };
      setSpot(here); search(here.lat, here.lng);
      api("/emergency/requests", { body: { transcript, ...here } }).catch(() => {});
    }, () => setStatus("Location is off or blocked. Allow it, or call 108 and describe where you are."), { enableHighAccuracy: true, timeout: 12000 });
  };
  useEffect(() => { handoff.emergency = undefined; locate(); }, []);

  const bbox = spot && [spot.lng - 0.03, spot.lat - 0.02, spot.lng + 0.03, spot.lat + 0.02].join(",");
  return (
    <div className="space-y-4 max-w-2xl mx-auto">
      <h1>{t("Emergency help")}</h1>
      <div className="grid grid-cols-1 gap-3">
        <a href="tel:108" className="btn btn-alert !min-h-20 !text-2xl"><LuPhone size={28} />{t("Call ambulance 108")}</a>
        <div className="grid grid-cols-2 gap-3"><a href="tel:112" className="btn !bg-ink"><LuPhone />{t("Call 112")}</a><a href="tel:102" className="btn !bg-ink">102 mother and child</a></div>
      </div>
      <section className="panel">
        <button className="btn btn-quiet w-full" onClick={() => voice.listening ? voice.stop() : voice.start(lang, (text) => { setSaid(text); locate(text); })}>
          {voice.listening ? <><LuSquare /> Stop</> : <><LuMic /> Say what happened</>}
        </button>
        <div className="text-center text-alert">{voice.listening && <Wave on />}</div>
        {(voice.interim || said) && <p className="mt-2">You said: <strong>{voice.interim || said}</strong></p>}
        {voice.error && <p className="text-alert mt-2">{voice.error}</p>}
        <p className="text-sm text-muted mt-2">While waiting: stay with the person, keep them still, and do not give food, drink or medicine unless an emergency operator tells you to.</p>
      </section>
      <button className="btn w-full" onClick={() => locate()}><LuLocateFixed />{t("Find help near me")}</button>
      {status && <Note tone="warn">{status}</Note>}
      {spot && <>
        <iframe title="Map of your location" className="w-full h-52 rounded-2xl border border-line" loading="lazy"
          src={`https://www.openstreetmap.org/export/embed.html?bbox=${bbox}&layer=mapnik&marker=${spot.lat},${spot.lng}`} />
        <p className="text-sm">Your location: {spot.lat.toFixed(5)}, {spot.lng.toFixed(5)}</p>
      </>}
      <a className="btn btn-quiet w-full" target="_blank" rel="noreferrer" href={`https://www.google.com/maps/search/hospital+ambulance/${spot ? `@${spot.lat},${spot.lng},14z` : ""}`}><LuNavigation />Open map search</a>
      {!!places?.length && <ul className="panel rows !py-1">{places.map((p) => <li key={`${p.name}${p.lat}`} className="py-3">
        <div className="flex gap-3">{p.kind === "ambulance" ? <LuAmbulance className="mt-1 text-alert shrink-0" size={22} /> : <LuHospital className="mt-1 text-teal shrink-0" size={22} />}
          <div className="flex-1"><p className="font-semibold">{p.name}</p><p className="text-sm text-muted">{p.km} km away{p.emergency_dept ? ", has emergency care" : ""}. {p.phone || "No phone number listed"}</p></div></div>
        <div className="flex gap-2 mt-2 pl-8">
          {p.phone && <a className="btn btn-sm" href={`tel:${p.phone.replace(/[^\d+]/g, "")}`}><LuPhone />{t("Call")}</a>}
          <a className="btn btn-quiet btn-sm" target="_blank" rel="noreferrer" href={`https://www.google.com/maps/dir/?api=1&destination=${p.lat},${p.lng}`}>{t("Directions")}</a>
        </div></li>)}</ul>}
      {places && <p className="text-sm text-muted">Hospital data from OpenStreetMap contributors. Call ahead to confirm services.</p>}
      <Feedback module="emergency" />
    </div>
  );
}
