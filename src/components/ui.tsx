// مكونات الواجهة المشتركة (Server Components)
import Link from "next/link";
import { ArrowRight, Check, Inbox, X } from "lucide-react";
import type { Tone } from "@/lib/labels";

const TONES: Record<Tone, { chip: string; dot: string }> = {
  gray: { chip: "bg-stone-100 text-stone-700", dot: "bg-stone-400" },
  blue: { chip: "bg-sky-50 text-sky-800", dot: "bg-sky-500" },
  amber: { chip: "bg-dawn-50 text-dawn-800", dot: "bg-dawn-400" },
  green: { chip: "bg-brand-50 text-brand-700", dot: "bg-brand-500" },
  red: { chip: "bg-red-50 text-red-700", dot: "bg-red-500" },
  violet: { chip: "bg-violet-50 text-violet-800", dot: "bg-violet-500" },
  teal: { chip: "bg-brand-50 text-brand-700", dot: "bg-brand-500" },
};

/** شارة: نقطة لون + نص (اللون ليس الحامل الوحيد للمعنى) */
export function Badge({ tone = "gray", children, dot = true }: { tone?: Tone; children: React.ReactNode; dot?: boolean }) {
  const t = TONES[tone];
  return (
    <span className={`inline-flex items-center gap-1.5 whitespace-nowrap rounded-full px-2.5 py-1 text-xs font-medium ${t.chip}`}>
      {dot && <span className={`h-1.5 w-1.5 rounded-full ${t.dot}`} aria-hidden />}
      {children}
    </span>
  );
}

export function StatusBadge({ map, value }: { map: Record<string, [string, Tone]>; value: string }) {
  const [label, tone] = map[value] ?? [value, "gray"];
  return <Badge tone={tone}>{label}</Badge>;
}

export function PageHeader({
  title, subtitle, actions, back,
}: {
  title: React.ReactNode;
  subtitle?: React.ReactNode;
  actions?: React.ReactNode;
  back?: { href: string; label: string };
}) {
  return (
    <header className="mb-7">
      {back && (
        <Link href={back.href} className="mb-3 inline-flex items-center gap-1.5 text-[13px] font-medium text-muted transition hover:text-brand-700">
          <ArrowRight className="h-4 w-4" /> {back.label}
        </Link>
      )}
      <div className="flex flex-wrap items-end justify-between gap-4">
        <div className="min-w-0">
          <h1 className="font-display text-[26px] font-bold leading-[1.5] text-ink sm:text-[28px]">{title}</h1>
          {subtitle && <div className="mt-1 max-w-2xl text-[14px] leading-7 text-muted">{subtitle}</div>}
        </div>
        {actions && <div className="flex flex-wrap items-center gap-2">{actions}</div>}
      </div>
    </header>
  );
}

/** لوحة محتوى. variant="side" للنماذج الجانبية حتى تتميز عن البيانات */
export function Card({
  title, description, actions, children, className = "", variant = "panel", flush = false,
}: {
  title?: React.ReactNode;
  description?: React.ReactNode;
  actions?: React.ReactNode;
  children: React.ReactNode;
  className?: string;
  variant?: "panel" | "side";
  flush?: boolean;
}) {
  return (
    <section className={`${variant === "side" ? "side" : "card"} ${className}`}>
      {(title || actions) && (
        <div className="flex flex-wrap items-start justify-between gap-2 px-5 pt-4">
          <div>
            {title && <h2 className="text-[15px] font-semibold text-ink">{title}</h2>}
            {description && <p className="mt-0.5 text-[13px] leading-6 text-muted">{description}</p>}
          </div>
          {actions}
        </div>
      )}
      <div className={flush ? "pt-3" : "p-5 pt-4"}>{children}</div>
    </section>
  );
}

export function Stat({ label, value, hint, tone = "default" }: { label: string; value: React.ReactNode; hint?: React.ReactNode; tone?: "default" | "attention" | "negative" | "muted" | "teal" | "amber" | "red" | "gray" }) {
  const t = { default: "", teal: "", attention: "text-dawn-800", amber: "text-dawn-800", negative: "text-red-700", red: "text-red-700", muted: "text-ink-3", gray: "text-ink-3" }[tone];
  return (
    <div className="card px-5 py-4">
      <div className="text-[13px] text-muted">{label}</div>
      <div className={`tabular mt-1.5 font-display text-[24px] font-bold leading-tight ${t}`}>{value}</div>
      {hint && <div className="mt-1 text-xs text-muted">{hint}</div>}
    </div>
  );
}

export function Empty({ children, title, action }: { children?: React.ReactNode; title?: string; action?: React.ReactNode }) {
  return (
    <div className="flex flex-col items-center justify-center gap-2 rounded-xl border border-dashed border-line px-6 py-10 text-center">
      <span className="grid h-11 w-11 place-items-center rounded-full bg-stone-100 text-stone-400"><Inbox className="h-5 w-5" /></span>
      {title && <div className="text-sm font-semibold text-ink">{title}</div>}
      {children && <div className="max-w-sm text-[13px] leading-6 text-muted">{children}</div>}
      {action}
    </div>
  );
}

export function Progress({ value, max }: { value: number; max: number }) {
  const pct = max > 0 ? Math.min(100, (value / max) * 100) : 0;
  const color = pct >= 100 ? "bg-red-500" : pct >= 85 ? "bg-dawn-400" : "bg-brand-500";
  return (
    <div className="flex items-center gap-2">
      <div className="h-1.5 flex-1 overflow-hidden rounded-full bg-stone-100" role="progressbar" aria-valuenow={Math.round(pct)} aria-valuemin={0} aria-valuemax={100}>
        <div className={`h-full rounded-full ${color}`} style={{ width: `${pct}%` }} />
      </div>
      <span className={`tabular w-10 text-end text-xs ${pct >= 85 ? "font-semibold text-dawn-800" : "text-muted"}`}>{pct.toFixed(0)}%</span>
    </div>
  );
}

/**
 * مسار الاعتماد: يوضح أين الطلب الآن ومن ينتظره.
 * current = فهرس المرحلة التي تنتظر الآن، complete = اكتمل المسار، rejected = توقف المسار
 */
export function Stepper({ steps, current, complete, rejected, rejectedLabel = "مرفوض" }: { steps: string[]; current: number; complete?: boolean; rejected?: boolean; rejectedLabel?: string }) {
  return (
    <ol className="flex flex-wrap items-center gap-y-3" aria-label="مسار الطلب">
      {steps.map((label, i) => {
        const done = !rejected && (complete || i < current);
        const now = !rejected && !complete && i === current;
        const last = i === steps.length - 1;
        return (
          <li key={label} className="flex items-center" aria-current={now ? "step" : undefined}>
            <span className="flex items-center gap-2">
              <span
                className={`grid h-6 w-6 shrink-0 place-items-center rounded-full text-[11px] font-bold ${
                  done ? "bg-brand-600 text-white" : now ? "bg-dawn-400 text-ink ring-4 ring-dawn-100" : "bg-stone-100 text-stone-400"
                }`}
              >
                {done ? <Check className="h-3.5 w-3.5" strokeWidth={3} /> : i + 1}
              </span>
              <span className={`text-[13px] ${now ? "font-semibold text-ink" : done ? "text-ink-3" : "text-stone-400"}`}>{label}</span>
            </span>
            {!last && <span className={`mx-2.5 h-px w-6 sm:w-10 ${done ? "bg-brand-500" : "bg-line"}`} />}
          </li>
        );
      })}
      {rejected && (
        <li className="ms-3 flex items-center gap-1.5 rounded-full bg-red-50 px-2.5 py-1 text-xs font-semibold text-red-700">
          <X className="h-3.5 w-3.5" /> {rejectedLabel}
        </li>
      )}
    </ol>
  );
}

export function Timeline({ items }: { items: { key: React.Key; title: React.ReactNode; meta: React.ReactNode; note?: string | null }[] }) {
  if (!items.length) return <Empty>لا توجد حركات بعد</Empty>;
  return (
    <ol className="relative">
      {items.map((it, i) => (
        <li key={it.key} className="relative flex gap-3 pb-5 last:pb-0">
          {i < items.length - 1 && <span className="absolute bottom-0 right-[5px] top-4 w-px bg-line" aria-hidden />}
          <span className={`relative mt-1.5 h-[11px] w-[11px] shrink-0 rounded-full border-2 ${i === items.length - 1 ? "border-brand-600 bg-brand-600" : "border-brand-500 bg-white"}`} />
          <div className="min-w-0">
            <div className="text-sm font-medium text-ink">{it.title}</div>
            <div className="mt-0.5 text-xs text-muted">{it.meta}</div>
            {it.note && <div className="mt-1.5 rounded-lg bg-stone-50 px-3 py-2 text-[13px] leading-6 text-ink-3">{it.note}</div>}
          </div>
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
      {hint && <span className="mt-1 block text-xs text-muted">{hint}</span>}
    </label>
  );
}

export function Dl({ rows }: { rows: [string, React.ReactNode][] }) {
  return (
    <dl className="grid grid-cols-1 gap-x-8 gap-y-4 sm:grid-cols-2">
      {rows.map(([k, v]) => (
        <div key={k} className="min-w-0">
          <dt className="text-xs text-muted">{k}</dt>
          <dd className="mt-1 text-[14px] leading-6 text-ink">{v}</dd>
        </div>
      ))}
    </dl>
  );
}

/** علامة «بانتظارك» — الكهرماني محجوز لها */
export function YourTurn({ children = "بانتظارك" }: { children?: React.ReactNode }) {
  return <span className="inline-flex items-center gap-1 rounded-full bg-dawn-400 px-2 py-0.5 text-[11px] font-bold text-ink">{children}</span>;
}
