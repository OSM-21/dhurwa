// شعار «ذروة»: قمة بخطوط كنتور
export function Mark({ size = 34, tone = "brand" }: { size?: number; tone?: "brand" | "light" }) {
  const bg = tone === "light" ? "#ffffff" : "#0e6b59";
  const fg = tone === "light" ? "#0e6b59" : "#ffffff";
  return (
    <svg width={size} height={size} viewBox="0 0 34 34" aria-hidden>
      <rect width="34" height="34" rx="10" fill={bg} />
      <path d="M6 25 L14.5 11.5 L19 18 L21.5 14.5 L28 25 Z" fill={fg} />
      <path d="M12.6 14.6 L14.5 11.5 L16.4 14.3" fill="none" stroke="#e3a23b" strokeWidth="1.6" strokeLinecap="round" strokeLinejoin="round" />
    </svg>
  );
}

export function Logo({ light }: { light?: boolean }) {
  return (
    <div className="flex items-center gap-2.5">
      <Mark tone={light ? "light" : "brand"} />
      <span className={`font-display text-[22px] font-bold leading-none ${light ? "text-white" : "text-ink"}`}>ذروة</span>
    </div>
  );
}

/** خطوط الكنتور: العنصر البصري المميز للمنصة */
export function Contours({ className = "", stroke = "currentColor", dot = true }: { className?: string; stroke?: string; dot?: boolean }) {
  const peaks = [
    "M0 300 L120 190 L190 250 L300 110 L380 200 L460 150 L600 300",
    "M0 300 L120 210 L190 262 L300 140 L380 220 L460 175 L600 300",
    "M0 300 L120 230 L190 272 L300 170 L380 240 L460 200 L600 300",
    "M0 300 L120 250 L190 282 L300 200 L380 258 L460 225 L600 300",
    "M0 300 L120 268 L190 290 L300 228 L380 274 L460 250 L600 300",
  ];
  return (
    <svg viewBox="0 0 600 300" preserveAspectRatio="none" className={className} aria-hidden>
      {peaks.map((d, i) => (
        <path key={i} d={d} fill="none" stroke={stroke} strokeWidth={i === 0 ? 1.6 : 1} strokeLinejoin="round" opacity={1 - i * 0.17} />
      ))}
      {dot && <circle cx="300" cy="110" r="4" fill="#e3a23b" />}
    </svg>
  );
}
