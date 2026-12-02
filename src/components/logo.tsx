export function Logo({ light }: { light?: boolean }) {
  return (
    <div className="flex items-center gap-2">
      <svg width="34" height="34" viewBox="0 0 34 34" aria-hidden>
        <rect width="34" height="34" rx="9" fill={light ? "#ffffff" : "#0e7563"} />
        <path d="M7 25 L14 13 L18 19 L21 15 L27 25 Z" fill={light ? "#0e7563" : "#ffffff"} />
      </svg>
      <span className={`text-xl font-bold ${light ? "text-white" : "text-ink"}`}>ذروة</span>
    </div>
  );
}
