import { useCallback, useEffect, useState } from "react";

export type User = { id: number; role: "patient" | "doctor"; name: string; email: string; phone: string; language: string; birth_year: number | null; allergies: string };
export type Doctor = { id: number; name: string; specialty: string; qualifications: string; experience_years: number; fee: number; report_fee: number; achievements: string; languages: string[]; hospital: string; city: string; registration_no: string; verified: boolean; accepting: boolean; rating: number | null; rating_count: number; favourite?: boolean; visits?: number; reviews?: { stars: number; comment: string }[] };
export type Appointment = { id: number; patient_id: number; doctor_id: number; starts_at: string; mode: "in_person" | "video"; status: "pending_payment" | "confirmed" | "completed" | "cancelled"; symptoms: string; video_suggested: boolean; video_note: string; hold_expires_at: string | null; doctor_name: string; specialty: string; fee: number; report_fee: number; hospital: string; patient_name: string; birth_year?: number; allergies?: string; patient_language: string; profile_id: number; profile?: Profile; intake?: any; cancel_reason: string; cancel_until: string; report_status: string | null; report_paid: boolean; my_rating: number | null };
export type Profile = { id: number; name: string; relation: string; birth_year: number | null; age: number | null; gender: string; blood_group: string; height: string; weight: string; conditions: { name: string; status: string; since: string; source: string }[]; ailments: { name: string }[]; disabilities: string; medications: string; current_medicines: string; allergies: string; past: string; pregnant: boolean; emergency_contact: string; history: any[]; recent: any; visits?: number; patient_id?: number; language?: string; phone?: string };
export type Video = { id?: number; topic?: string; title: string; url: string; source?: string; note?: string };

export const LANGUAGES: Record<string, string> = { en: "English", kn: "ಕನ್ನಡ", hi: "हिन्दी", te: "తెలుగు", ta: "தமிழ்", ml: "മലയാളം", mr: "मराठी", bn: "বাংলা", gu: "ગુજરાતી" };
export const SPECIALTIES = ["General Medicine", "Cardiology", "Dermatology", "Orthopaedics", "Paediatrics", "Gynaecology", "Neurology", "Pulmonology", "Gastroenterology", "ENT", "Psychiatry"];

export const store = {
  get(key: string) { try { return localStorage.getItem(key); } catch { return null; } },
  set(key: string, value: string | null) { try { value === null ? localStorage.removeItem(key) : localStorage.setItem(key, value); } catch { /* private mode */ } },
};

/** Short-lived values passed between screens, such as what the voice assistant heard. */
export const handoff: { symptoms?: string; question?: string; summary?: string; emergency?: string; intake?: any; narrative?: string; doctor?: number } = {};

export class ApiError extends Error { constructor(message: string, public status: number) { super(message); } }

export async function api<T = any>(path: string, options: { method?: string; body?: unknown } = {}): Promise<T> {
  const method = options.method || (options.body !== undefined ? "POST" : "GET");
  const token = store.get("token");
  const attempt = () => {
    const controller = new AbortController();
    const timer = setTimeout(() => controller.abort(), 30000);
    return fetch("/api" + path, {
      method, signal: controller.signal,
      headers: { "content-type": "application/json", ...(token ? { authorization: `Bearer ${token}` } : {}) },
      body: options.body !== undefined ? JSON.stringify(options.body) : undefined,
    }).finally(() => clearTimeout(timer));
  };
  let response: Response;
  try {
    // Reading is safe to retry once on a weak connection; changes are not repeated automatically.
    response = await attempt().catch((error) => { if (method === "GET") return attempt(); throw error; });
  } catch {
    throw new ApiError("Cannot reach NLPulse. Check your internet connection and try again.", 0);
  }
  const data = await response.json().catch(() => ({}));
  if (!response.ok) {
    if (response.status === 401 && token) { store.set("token", null); window.dispatchEvent(new Event("signed-out")); }
    const detail = Array.isArray(data.detail) ? data.detail.map((d: any) => `${d.loc?.at(-1)}: ${d.msg}`).join(". ") : data.detail;
    throw new ApiError(detail || "Something went wrong on the server. Try again.", response.status);
  }
  return data as T;
}

export function useLoad<T>(path: string | null, refreshMs = 0) {
  const [data, setData] = useState<T | null>(null);
  const [error, setError] = useState("");
  const reload = useCallback(() => {
    if (!path) return;
    api<T>(path).then((d) => { setData(d); setError(""); }).catch((e) => setError(e.message));
  }, [path]);
  useEffect(() => {
    setData(null); reload();
    if (!refreshMs) return;
    const timer = setInterval(reload, refreshMs);
    return () => clearInterval(timer);
  }, [reload, refreshMs]);
  return { data, error, reload };
}

export const go = (to: string) => { location.hash = to; };
export const newKey = () => Date.now().toString(36) + Math.random().toString(36).slice(2, 12);
const IST = "Asia/Kolkata";
export const when = (iso: string) => new Date(iso).toLocaleString("en-IN", { timeZone: IST, weekday: "short", day: "numeric", month: "short", hour: "numeric", minute: "2-digit" });
export const clock = (iso: string) => new Date(iso).toLocaleTimeString("en-IN", { timeZone: IST, hour: "numeric", minute: "2-digit" });
export const dayParts = (iso: string) => {
  const d = new Date(iso);
  return { day: d.toLocaleDateString("en-IN", { timeZone: IST, day: "numeric" }), month: d.toLocaleDateString("en-IN", { timeZone: IST, month: "short" }) };
};
export const istDate = (offset: number) => new Date(Date.now() + offset * 86400000).toLocaleDateString("en-CA", { timeZone: IST });
