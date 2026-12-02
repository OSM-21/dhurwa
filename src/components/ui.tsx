// مكونات واجهة بسيطة مشتركة (Server Components)
import Link from "next/link";
import type { Tone } from "@/lib/labels";

const TONES: Record<Tone, string> = {
  gray: "bg-stone-100 text-stone-700 ring-stone-200",
  blue: "bg-sky-50 text-sky-700 ring-sky-200",
  amber: "bg-amber-50 text-amber-800 ring-amber-200",
  green: "bg-emerald-50 text-emerald-700 ring-emerald-200",
  red: "bg-red-50 text-red-700 ring-red-200",
  violet: "bg-violet-50 text-violet-700 ring-violet-200",
  teal: "bg-brand-50 text-brand-700 ring-brand-100",
};

export function Badge({ tone = "gray", children }: { tone?: Tone; children: React.ReactNode }) {
  return (
    <span className={`inline-flex items-center rounded-full px-2.5 py-0.5 text-xs font-medium ring-1 ring-inset whitespace-nowrap ${TONES[tone]}`}>
      {children}
    </span>
  );
}

/** شارة حالة من جدول الترجمة */
export function StatusBadge({ map, value }: { map: Record<string, [string, Tone]>; value: string }) {
  const [label, tone] = map[value] ?? [value, "gray"];
  return <Badge tone={tone}>{label}</Badge>;
}

export function PageHeader({
  title,
  subtitle,
  actions,
  back,
}: {
  title: string;
  subtitle?: React.ReactNode;
  actions?: React.ReactNode;
  back?: { href: string; label: string };
}) {
  return (
    <div className="mb-6">
      {back && (
        <Link href={back.href} className="mb-2 inline-block text-sm text-stone-500 hover:text-brand-600">
          → {back.label}
        </Link>
      )}
      <div className="flex flex-wrap items-end justify-between gap-3">
        <div>
          <h1 className="text-2xl font-bold text-ink">{title}</h1>
          {subtitle && <p className="mt-1 text-sm text-stone-500">{subtitle}</p>}
        </div>
        {actions && <div className="flex flex-wrap gap-2">{actions}</div>}
      </div>
    </div>
  );
}

export function Card({ title, actions, children, className = "" }: { title?: React.ReactNode; actions?: React.ReactNode; children: React.ReactNode; className?: string }) {
  return (
    <section className={`card ${className}`}>
      {(title || actions) && (
        <div className="flex flex-wrap items-center justify-between gap-2 border-b border-stone-100 px-4 py-3">
          {title && <h2 className="font-semibold">{title}</h2>}
          {actions}
        </div>
      )}
      <div className="p-4">{children}</div>
    </section>
  );
}

export function Stat({ label, value, hint, tone = "teal" }: { label: string; value: React.ReactNode; hint?: React.ReactNode; tone?: "teal" | "amber" | "red" | "gray" }) {
  const bar = { teal: "bg-brand-500", amber: "bg-amber-400", red: "bg-red-500", gray: "bg-stone-300" }[tone];
  return (
    <div className="card relative overflow-hidden p-4">
      <div className={`absolute inset-y-0 right-0 w-1 ${bar}`} />
      <div className="text-sm text-stone-500">{label}</div>
      <div className="tabular mt-1 text-2xl font-bold">{value}</div>
      {hint && <div className="mt-1 text-xs text-stone-500">{hint}</div>}
    </div>
  );
}

export function Empty({ children }: { children: React.ReactNode }) {
  return <div className="rounded-lg border border-dashed border-stone-300 p-8 text-center text-sm text-stone-500">{children}</div>;
}

/** شريط تقدم المبلغ المصروف من المعتمد */
export function Progress({ value, max }: { value: number; max: number }) {
  const pct = max > 0 ? Math.min(100, (value / max) * 100) : 0;
  const color = pct >= 100 ? "bg-red-500" : pct >= 85 ? "bg-amber-400" : "bg-brand-500";
  return (
    <div className="h-2 w-full overflow-hidden rounded-full bg-stone-100" title={`${pct.toFixed(0)}%`}>
      <div className={`h-full ${color}`} style={{ width: `${pct}%` }} />
    </div>
  );
}

/** خط زمني لسجل الحركات */
export function Timeline({ items }: { items: { key: React.Key; title: React.ReactNode; meta: React.ReactNode; note?: string | null }[] }) {
  if (!items.length) return <Empty>لا توجد حركات بعد</Empty>;
  return (
    <ol className="relative space-y-4 border-s-2 border-stone-200 ps-5">
      {items.map((it) => (
        <li key={it.key} className="relative">
          <span className="absolute -start-[27px] top-1.5 h-3 w-3 rounded-full border-2 border-white bg-brand-500 ring-2 ring-brand-100" />
          <div className="text-sm font-medium">{it.title}</div>
          <div className="text-xs text-stone-500">{it.meta}</div>
          {it.note && <div className="mt-1 rounded-md bg-stone-50 px-2 py-1 text-sm text-stone-700">{it.note}</div>}
        </li>
      ))}
    </ol>
  );
}

export function Field({ label, children, hint }: { label: string; children: React.ReactNode; hint?: string }) {
  return (
    <label className="block">
      <span className="label">{label}</span>
      {children}
      {hint && <span className="mt-1 block text-xs text-stone-500">{hint}</span>}
    </label>
  );
}

export function Dl({ rows }: { rows: [string, React.ReactNode][] }) {
  return (
    <dl className="grid grid-cols-1 gap-x-6 gap-y-3 sm:grid-cols-2">
      {rows.map(([k, v]) => (
        <div key={k}>
          <dt className="text-xs text-stone-500">{k}</dt>
          <dd className="mt-0.5 text-sm">{v}</dd>
        </div>
      ))}
    </dl>
  );
}
