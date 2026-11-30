import { LuBookOpen, LuChevronRight, LuHeartPulse, LuLanguages, LuMic, LuPlay, LuSiren, LuStethoscope, LuUserRound, LuVideo } from "react-icons/lu";
import { clock, dayParts, useLoad, type Appointment, type Video } from "../lib";
import { useApp, useT, Wave } from "../ui";
import { Buddy } from "../buddy";

export function Home() {
  const { user, openVoice, profile } = useApp();
  const t = useT();
  const visits = useLoad<Appointment[]>("/appointments", 30000);
  const shared = useLoad<(Video & { id: number; doctor_name: string })[]>("/recommendations");
  const next = visits.data?.filter((a) => a.status === "confirmed" && new Date(a.starts_at).getTime() > Date.now() - 3600000).at(-1);
  const actions = [
    ["/intake", "New symptom report", LuHeartPulse], ["/doctors", "Book a doctor", LuStethoscope], ["/details", "Patient details", LuUserRound],
    ["/translate", "Translate with your doctor", LuLanguages], ["/guide/ask", "Ask a health question", LuBookOpen],
  ] as const;
  return (
    <div className="grid grid-cols-1 gap-4 md:grid-cols-5">
      <div className="md:col-span-3 space-y-4">
        <section className="rounded-3xl bg-ink text-white p-6 pb-5">
          <div className="float-right -mt-2 -mr-2"><Buddy size={84} /></div>
          <p className="text-marigold font-semibold text-lg">{t("Namaste")}, {user!.name.split(" ")[0]}</p>
          <h1 className="mt-1 max-w-[18ch]">{t("How can we help today?")}</h1>
          <button className="chip !bg-white/10 !text-white mt-3" onClick={() => window.dispatchEvent(new Event("who-today"))}>Helping: {profile || user!.name}. Change</button>
          <button onClick={openVoice} className="mt-5 flex w-full items-center gap-4 rounded-full bg-white/10 p-2 pr-5 text-left">
            <span className="grid place-items-center w-16 h-16 shrink-0 rounded-full bg-marigold text-ink"><LuMic size={30} /></span>
            <span className="font-semibold text-lg flex-1">{t("Tap and speak")}</span><span className="text-marigold"><Wave on={false} /></span>
          </button>
        </section>
        <a href="#/emergency" className="flex items-center gap-4 rounded-2xl bg-alert text-white p-4">
          <LuSiren size={30} /><span className="flex-1"><span className="block text-xl font-bold">{t("Emergency help")}</span><span className="block opacity-90">{t("Ambulance and nearby hospitals")}</span></span><LuChevronRight size={24} />
        </a>
        <ul className="panel rows !py-1">{actions.map(([to, label, Icon]) => <li key={to}><a href={"#" + to} className="flex items-center gap-4 py-4">
          <span className="grid place-items-center w-11 h-11 rounded-xl bg-teal-soft text-teal"><Icon size={23} /></span><span className="flex-1 font-semibold">{t(label)}</span><LuChevronRight className="text-muted" /></a></li>)}</ul>
      </div>
      <div className="md:col-span-2 space-y-4">
        {next && <section className="panel">
          <h2 className="mb-3">{t("Next visit")}</h2>
          <div className="flex gap-4">
            <div className="rounded-xl bg-marigold-soft w-16 h-16 grid place-content-center text-center shrink-0"><span className="block text-2xl font-bold leading-none">{dayParts(next.starts_at).day}</span><span className="block text-sm">{dayParts(next.starts_at).month}</span></div>
            <div><p className="font-semibold">{next.doctor_name}</p><p className="text-muted">{next.specialty}</p><p>{clock(next.starts_at)}, {next.mode === "video" ? "video call" : "in person"}</p></div>
          </div>
          <div className="flex gap-2 mt-3">
            {(next.mode === "video" || next.video_suggested) && <a className="btn btn-sm" href={`#/call/${next.id}`}><LuVideo />Join call</a>}
            <a className="btn btn-quiet btn-sm" href="#/visits">All visits</a>
          </div>
        </section>}
        {!!shared.data?.length && <section className="panel">
          <h2>{t("From your doctor")}</h2>
          <ul className="rows">{shared.data.slice(0, 4).map((r) => <li key={r.id}><a className="flex gap-3 py-3" href={r.url} target="_blank" rel="noreferrer">
            <LuPlay className="mt-1 shrink-0 text-teal" /><span><span className="block font-semibold">{r.title}</span><span className="block text-sm text-muted">{r.doctor_name}{r.note ? `: ${r.note}` : ""}</span></span></a></li>)}</ul>
        </section>}
      </div>
    </div>
  );
}
