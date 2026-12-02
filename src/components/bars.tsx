// رسم أعمدة أفقية بسيط (سلسلة واحدة، لون واحد للحجم) — بدون مكتبات
export function Bars({ data, format = (n) => String(n) }: { data: { label: string; value: number }[]; format?: (n: number) => string }) {
  const max = Math.max(...data.map((d) => d.value), 1);
  return (
    <ul className="space-y-2.5" role="table" aria-label="رسم بياني">
      {data.map((d) => (
        <li key={d.label} className="group grid grid-cols-[110px_1fr_auto] items-center gap-3 text-sm" role="row" title={`${d.label}: ${format(d.value)}`}>
          <span className="truncate text-stone-600" role="cell">{d.label}</span>
          <div className="h-2.5 rounded-full bg-stone-100" role="presentation">
            <div className="h-full rounded-full bg-brand-500 transition-colors group-hover:bg-brand-600" style={{ width: `${(d.value / max) * 100}%` }} />
          </div>
          <span className="tabular w-24 text-end font-medium" role="cell">{format(d.value)}</span>
        </li>
      ))}
    </ul>
  );
}
