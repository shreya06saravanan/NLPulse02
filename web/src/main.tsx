import { useEffect, useState } from "react";
import { createRoot } from "react-dom/client";
import { LuBell, LuBookOpen, LuCalendarDays, LuHouse, LuLanguages, LuMic, LuSiren, LuStethoscope, LuUserRound, LuUsers } from "react-icons/lu";
import { api, go, LANGUAGES, store, useLoad, when, type User } from "./lib";
import { App, Empty, Sheet, useApp, useT } from "./ui";
import { Auth, Account } from "./pages/Account";
import { Home } from "./pages/Home";
import { Emergency } from "./pages/Emergency";
import { Doctors, DoctorProfile } from "./pages/Doctors";
import { Visits, Report } from "./pages/Visits";
import { Guide } from "./pages/Guide";
import { Translate } from "./pages/Translate";
import { Call } from "./pages/Call";
import { Schedule, Patients } from "./pages/DoctorHome";
import { ReportEditor } from "./pages/ReportEditor";
import { Practice } from "./pages/Practice";
import { VoiceBar, Welcome, WhoSheet } from "./pages/Welcome";
import { Details } from "./pages/Details";
import { Intake } from "./pages/Intake";
import { handoff } from "./lib";
import { analyse, urgentIn } from "./health";
import C from "./content.json";
import { cancelFlow, flow, hooks, say, say1, setVoiceLanguage, startVoice, voiceStore } from "./voice";

const PATIENT_NAV = [["/", "Home", LuHouse], ["/doctors", "Doctors", LuStethoscope], ["voice", "Speak", LuMic], ["/visits", "Visits", LuCalendarDays], ["/guide", "Guide", LuBookOpen]] as const;
const DOCTOR_NAV = [["/", "Schedule", LuCalendarDays], ["/patients", "Patients", LuUsers], ["/translate", "Translate", LuLanguages], ["/practice", "Profile", LuStethoscope]] as const;

function useRoute() {
  const read = () => location.hash.slice(1).split("?")[0] || "/";
  const [path, setPath] = useState(read);
  useEffect(() => {
    const change = () => { setPath(read()); window.scrollTo(0, 0); };
    window.addEventListener("hashchange", change);
    return () => window.removeEventListener("hashchange", change);
  }, []);
  return path;
}

function Notifications() {
  const { data, reload } = useLoad<any[]>("/notifications", 20000);
  const [open, setOpen] = useState(false);
  const unread = data?.filter((n) => !n.read_at).length || 0;
  return <>
    <button className="relative p-2" aria-label={`Notifications, ${unread} unread`} onClick={() => setOpen(true)}>
      <LuBell size={23} />{unread > 0 && <span className="absolute top-0 right-0 min-w-5 h-5 px-1 rounded-full bg-marigold text-ink text-xs font-bold grid place-items-center">{unread}</span>}
    </button>
    {open && <Sheet title="Notifications" onClose={() => { setOpen(false); api("/notifications/read", { method: "POST" }).then(reload).catch(() => {}); }}>
      {!data?.length ? <Empty title="Nothing yet">Booking, payment and report updates appear here.</Empty> :
        <ul className="panel rows !py-1">{data.map((n) => <li key={n.id}><button className="text-left w-full py-3" onClick={() => { setOpen(false); if (n.link) go(n.link); api("/notifications/read", { method: "POST" }).then(reload).catch(() => {}); }}>
          <span className={`block ${n.read_at ? "" : "font-bold"}`}>{n.title}</span><span className="block text-muted">{n.body}</span><span className="block text-sm text-muted">{when(n.created_at)}</span></button></li>)}</ul>}
    </Sheet>}
  </>;
}

function Shell() {
  const { user, lang, setLang, openVoice } = useApp();
  const t = useT();
  const path = useRoute();
  const [online, setOnline] = useState(navigator.onLine);
  useEffect(() => {
    const update = () => setOnline(navigator.onLine);
    window.addEventListener("online", update); window.addEventListener("offline", update);
    return () => { window.removeEventListener("online", update); window.removeEventListener("offline", update); };
  }, []);

  const [, section, id] = path.split("/");
  const doctor = user?.role === "doctor";
  let page;
  if (section === "emergency") page = <Emergency />;
  else if (!user) page = <Auth />;
  else if (section === "translate") page = <Translate />;
  else if (section === "account") page = <Account />;
  else if (section === "call") page = <Call key={id} id={Number(id)} />;
  else if (doctor) page = section === "report" ? <ReportEditor key={id} id={Number(id)} /> : section === "patients" ? <Patients /> : section === "practice" ? <Practice /> : <Schedule />;
  else if (section === "doctors") page = id ? <DoctorProfile key={id} id={Number(id)} /> : <Doctors />;
  else if (section === "visits") page = <Visits />;
  else if (section === "report") page = <Report key={id} id={Number(id)} />;
  else if (section === "guide") page = <Guide />;
  else if (section === "intake") page = <Intake />;
  else if (section === "details") page = <Details adding={id === "new"} />;
  else page = <Home />;

  const nav = user ? (doctor ? DOCTOR_NAV : PATIENT_NAV) : [];
  const current = (to: string) => (to === "/" ? !section : path.startsWith(to));
  return (
    <div className="min-h-dvh md:flex">
      {user && <aside className="no-print hidden md:flex md:flex-col w-60 shrink-0 bg-ink text-white p-4 sticky top-0 h-dvh">
        <a href="#/" className="flex items-center gap-2 text-2xl font-bold mb-6"><img src="/icon.svg" alt="" className="w-9 h-9 rounded-lg" />NLPulse</a>
        <nav className="space-y-1">{nav.map(([to, label, Icon]) => to === "voice"
          ? <button key={to} onClick={openVoice} className="flex w-full items-center gap-3 rounded-xl px-3 min-h-12 bg-marigold text-ink font-semibold my-2"><Icon size={22} />{t("Tap and speak")}</button>
          : <a key={to} href={"#" + to} aria-current={current(to) ? "page" : undefined} className={`flex items-center gap-3 rounded-xl px-3 min-h-12 ${current(to) ? "bg-white/15 font-semibold" : "hover:bg-white/10"}`}><Icon size={22} />{t(label)}</a>)}</nav>
        {!doctor && <a href="#/emergency" className="btn btn-alert mt-auto"><LuSiren />{t("Emergency help")}</a>}
      </aside>}
      <div className="flex-1 min-w-0">
        <header className="no-print flex items-center gap-2 px-4 md:px-8 py-3 pt-[calc(.75rem+env(safe-area-inset-top))]">
          <a href="#/" className={`flex items-center gap-2 text-xl font-bold ${user ? "md:invisible" : ""}`}><img src="/icon.svg" alt="" className="w-8 h-8 rounded-lg" />NLPulse</a>
          <div className="ml-auto flex items-center gap-1">
            <select aria-label="Language" className="chip" value={lang} onChange={(e) => setLang(e.target.value)}>{Object.entries(LANGUAGES).map(([code, name]) => <option key={code} value={code}>{name}</option>)}</select>
            {user && <><Notifications /><a href="#/account" aria-label={t("Account")} className="p-2"><LuUserRound size={23} /></a></>}
          </div>
        </header>
        {!online && <div className="bg-marigold px-4 py-2 text-center font-semibold" role="status">You are offline. Emergency numbers still work: <a className="underline" href="tel:108">108</a></div>}
        <main className="px-4 md:px-8 pb-48 md:pb-24 max-w-5xl mx-auto">{page}</main>
      </div>
      {user && <nav className="no-print md:hidden fixed bottom-0 inset-x-0 z-40 bg-white border-t border-line flex pb-[env(safe-area-inset-bottom)]">
        {nav.map(([to, label, Icon]) => to === "voice"
          ? <button key={to} onClick={openVoice} className="flex-1 flex flex-col items-center text-[.8rem] font-bold"><span className="grid place-items-center w-16 h-16 -mt-6 rounded-full bg-marigold ring-4 ring-mist"><Icon size={28} /></span>{t(label)}</button>
          : <a key={to} href={"#" + to} aria-current={current(to) ? "page" : undefined} className={`flex-1 flex flex-col items-center justify-center gap-0.5 min-h-16 text-[.8rem] ${current(to) ? "text-teal font-bold" : "text-muted"}`}><Icon size={23} />{t(label)}</a>)}
      </nav>}
    </div>
  );
}

function Root() {
  const [user, setUser] = useState<User | null>(null);
  const [ready, setReady] = useState(!store.get("token"));
  const [lang, setLangState] = useState(store.get("lang") || "en");
  const [welcome, setWelcome] = useState(() => { try { return !sessionStorage.getItem("greeted"); } catch { return true; } });
  const [who, setWho] = useState(false);
  const [profile, setProfile] = useState("");
  const [llm, setLlm] = useState("");
  const setLang = (l: string) => { setLangState(l); store.set("lang", l); document.documentElement.lang = l; };
  const setSession = (u: User | null, token?: string) => {
    if (token) store.set("token", token);
    if (!u) store.set("token", null);
    if (u && !store.get("lang")) setLang(u.language);
    if (u?.role === "patient" && u.id !== user?.id) api("/profiles").then((d) => { setProfile(d.profiles.find((p: any) => p.id === d.active)?.name || ""); if (d.profiles.length > 1) setWho(true); });
    if (!u) setProfile("");
    // After signing in by voice, say what can be done next (the family question speaks for itself).
    if (u && u.id !== user?.id && voiceStore.get().on) setTimeout(() => { if (u.role === "doctor" || !document.querySelector('[role="dialog"]')) flow(() => say(say1("ready", lang), lang)); }, 1500);
    setUser(u);
  };
  useEffect(() => {
    const restore = () => { if (store.get("token")) api<User>("/me").then(setUser).catch(() => {}).finally(() => setReady(true)); };
    restore();
    window.addEventListener("online", restore);
    api("/capabilities").then((c) => setLlm(c.llm)).catch(() => {});
    const out = () => setUser(null);
    window.addEventListener("signed-out", out);
    if ("serviceWorker" in navigator) navigator.serviceWorker.register("/sw.js").catch(() => {});
    return () => { window.removeEventListener("signed-out", out); window.removeEventListener("online", restore); };
  }, []);
  useEffect(() => { setVoiceLanguage(lang); }, [lang]);
  useEffect(() => {
    if (store.get("large") === "1") document.documentElement.classList.add("large-text");
    if (user?.role === "patient") api("/profiles").then((d) => setProfile(d.profiles.find((p: any) => p.id === d.active)?.name || "")).catch(() => {});
  }, [user?.id]);
  useEffect(() => {
    const open = () => { if (user?.role === "patient") setWho(true); };
    const change = (e: any) => setLang(e.detail);
    window.addEventListener("who-today", open); window.addEventListener("voice-language", change);
    // Spoken sentences that are not button names: health problems start a report, questions are answered aloud.
    hooks.free = async (text) => {
      if (user?.role !== "patient") return false;
      const { intent } = await api("/assistant/intent", { body: { text, language: lang } });
      if (intent === "triage" || (analyse(text, lang).symptoms.length && !urgentIn(text, C.redFlags))) { handoff.narrative = text; handoff.doctor = undefined; go("/intake"); return true; }
      if (intent === "guide") { const answer = await api("/guide/chat", { body: { text, language: lang } }); await say(`${answer.answer} ${answer.safety_note}`, answer.language); return true; }
      return false;
    };
    return () => { window.removeEventListener("who-today", open); window.removeEventListener("voice-language", change); };
  }, [user?.id, lang]);
  if (!ready) return <p className="p-6">Opening NLPulse. For a medical emergency call <a className="underline" href="tel:108">108</a>.</p>;
  const greeted = () => { try { sessionStorage.setItem("greeted", "1"); } catch { /* ignore */ } setWelcome(false); };
  return <App.Provider value={{ user, lang, setLang, setSession, openVoice: () => { cancelFlow(); startVoice(); flow(() => say(say1("ready", lang), lang)); }, llm, profile, setProfile }}>
    <Shell />
    {welcome ? <Welcome onDone={greeted} /> : <>{who && user && <WhoSheet onClose={() => setWho(false)} onPicked={(p) => { setProfile(p.name); window.dispatchEvent(new Event("hashchange")); }} />}<VoiceBar /></>}
  </App.Provider>;
}

createRoot(document.getElementById("root")!).render(<Root />);
