// "Pulse", the app's helper character, and a small celebration animation.
export function Buddy({ mood = "idle", size = 96 }: { mood?: "idle" | "listening" | "speaking" | "happy"; size?: number }) {
  return (
    <svg className={`buddy ${mood}`} width={size} height={size} viewBox="0 0 120 120" aria-hidden>
      <circle className="ring" cx="60" cy="62" r="52" fill="none" stroke="#f5a623" strokeWidth="3" />
      <g className="body">
        <path d="M60 14C82 38 100 53 100 75a40 36 0 0 1-80 0C20 53 38 38 60 14Z" fill="#37b3a6" />
        <g className="eyes" fill="#0e2a33"><ellipse cx="45" cy="66" rx="5" ry="7" /><ellipse cx="75" cy="66" rx="5" ry="7" /></g>
        <g fill="#fff"><circle cx="47" cy="63" r="2" /><circle cx="77" cy="63" r="2" /></g>
        <g fill="#ff9a8b" opacity=".8"><circle cx="34" cy="78" r="6" /><circle cx="86" cy="78" r="6" /></g>
        <path className="mouth" d="M50 80q10 11 20 0" fill="none" stroke="#0e2a33" strokeWidth="4" strokeLinecap="round" />
        <path d="M38 96h12l5-8 8 14 6-6h13" fill="none" stroke="#fff" strokeWidth="3" strokeLinecap="round" strokeLinejoin="round" />
      </g>
    </svg>
  );
}
export const Celebrate = () => <div className="celebrate" aria-hidden>{Array.from({ length: 14 }, (_, i) => <span key={i} style={{ left: `${(i * 7.3) % 100}%`, animationDelay: `${(i % 5) * 0.15}s`, color: i % 2 ? "#f5a623" : "#e5544b" }}>♥</span>)}</div>;
