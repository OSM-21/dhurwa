"use client";
// الهيكل العام: شريط جانبي بلون الحبر على الكمبيوتر، ودرج منزلق على الجوال
import Link from "next/link";
import { usePathname } from "next/navigation";
import { useEffect, useState } from "react";
import {
  Bell, BriefcaseBusiness, FileText, Headset, House, LogOut, Menu, Package, PiggyBank, Sparkles, X, type LucideIcon,
} from "lucide-react";
import { Contours, Logo } from "./logo";

const ICONS: Record<string, LucideIcon> = {
  home: House, custody: BriefcaseBusiness, budgets: PiggyBank, crm: Headset, items: Package, documents: FileText, dev: Sparkles,
};

export type NavItem = { href: string; label: string; icon: keyof typeof ICONS | string; badge?: number; children?: { href: string; label: string }[] };

export function Shell({
  nav, user, unread, logout, children,
}: {
  nav: NavItem[];
  user: { name: string; roleLabel: string; scope: string | null };
  unread: number;
  logout: () => Promise<void>;
  children: React.ReactNode;
}) {
  const path = usePathname();
  const [open, setOpen] = useState(false);
  useEffect(() => setOpen(false), [path]);
  const active = (href: string) => (href === "/" ? path === "/" : path === href || path.startsWith(href + "/"));
  const initials = user.name.trim()[0];

  const sidebar = (
    <div className="flex h-full flex-col bg-ink text-white">
      <div className="relative overflow-hidden px-5 pb-6 pt-6">
        <Contours dot={false} className="pointer-events-none absolute -bottom-2 inset-x-0 h-20 w-full text-white/10" />
        <Link href="/" className="relative"><Logo light /></Link>
        <p className="relative mt-2 text-xs text-white/50">المنصة الموحدة لشركة ذروة الصعود</p>
      </div>

      <nav className="scroll-quiet flex-1 space-y-0.5 overflow-y-auto px-3 pb-4" aria-label="القائمة الرئيسية">
        {nav.map((n) => {
          const Icon = ICONS[n.icon] ?? House;
          const on = active(n.href);
          return (
            <div key={n.href}>
              <Link
                href={n.href}
                aria-current={on ? "page" : undefined}
                className={`group relative flex items-center gap-3 rounded-lg px-3 py-2.5 text-[14px] font-medium transition ${
                  on ? "bg-ink-2 text-white" : "text-white/65 hover:bg-white/5 hover:text-white"
                }`}
              >
                {on && <span className="absolute inset-y-2 right-0 w-[3px] rounded-full bg-dawn-400" />}
                <Icon className={`h-[18px] w-[18px] shrink-0 ${on ? "text-brand-200" : "text-white/45 group-hover:text-white/80"}`} strokeWidth={1.8} />
                <span className="flex-1">{n.label}</span>
                {!!n.badge && (
                  <span className="tabular grid h-5 min-w-5 place-items-center rounded-full bg-dawn-400 px-1.5 text-[11px] font-bold text-ink">{n.badge}</span>
                )}
              </Link>
              {n.children && on && (
                <div className="my-1 me-0 ms-[30px] space-y-0.5 border-s border-white/10 ps-3">
                  {n.children.map((c) => (
                    <Link
                      key={c.href}
                      href={c.href}
                      aria-current={path === c.href ? "page" : undefined}
                      className={`block rounded-md px-2.5 py-1.5 text-[13px] transition ${
                        path === c.href ? "bg-white/10 font-semibold text-white" : "text-white/55 hover:text-white"
                      }`}
                    >
                      {c.label}
                    </Link>
                  ))}
                </div>
              )}
            </div>
          );
        })}
      </nav>

      <div className="border-t border-white/10 p-3">
        <div className="flex items-center gap-3 rounded-lg p-2">
          <span className="grid h-9 w-9 shrink-0 place-items-center rounded-full bg-brand-600 font-display text-[15px] font-bold">{initials}</span>
          <div className="min-w-0 flex-1">
            <div className="truncate text-sm font-semibold">{user.name}</div>
            <div className="truncate text-xs text-white/50">{user.roleLabel}{user.scope && user.scope !== user.roleLabel ? ` · ${user.scope}` : ""}</div>
          </div>
          <form action={logout}>
            <button className="rounded-md p-2 text-white/50 transition hover:bg-white/10 hover:text-white" aria-label="تسجيل الخروج" title="تسجيل الخروج">
              <LogOut className="h-4 w-4 -scale-x-100" />
            </button>
          </form>
        </div>
      </div>
    </div>
  );

  return (
    <div className="min-h-screen lg:flex">
      <aside className="sticky top-0 hidden h-screen w-[272px] shrink-0 lg:block">{sidebar}</aside>

      {/* الجوال */}
      <header className="sticky top-0 z-30 flex items-center justify-between border-b border-line bg-white/90 px-3 py-2.5 backdrop-blur lg:hidden">
        <button className="rounded-lg p-2 text-ink hover:bg-stone-100" onClick={() => setOpen(true)} aria-label="فتح القائمة">
          <Menu className="h-5 w-5" />
        </button>
        <Link href="/"><Logo /></Link>
        <BellLink unread={unread} />
      </header>
      <div className={`fixed inset-0 z-40 lg:hidden ${open ? "" : "pointer-events-none"}`} aria-hidden={!open}>
        <div className={`absolute inset-0 bg-ink/40 transition-opacity ${open ? "opacity-100" : "opacity-0"}`} onClick={() => setOpen(false)} />
        <div className={`absolute inset-y-0 right-0 w-[280px] shadow-2xl transition-transform duration-200 ${open ? "translate-x-0" : "translate-x-full"}`}>
          <button className="absolute left-3 top-5 z-10 rounded-md p-1.5 text-white/60 hover:bg-white/10" onClick={() => setOpen(false)} aria-label="إغلاق القائمة">
            <X className="h-5 w-5" />
          </button>
          {sidebar}
        </div>
      </div>

      <div className="min-w-0 flex-1">
        <div className="hidden items-center justify-end gap-2 px-8 pt-5 lg:flex">
          <BellLink unread={unread} />
        </div>
        <main className="mx-auto max-w-[1240px] px-4 pb-16 pt-5 sm:px-6 lg:px-8 lg:pt-1">{children}</main>
      </div>
    </div>
  );
}

function BellLink({ unread }: { unread: number }) {
  return (
    <Link
      href="/notifications"
      className="relative grid h-10 w-10 place-items-center rounded-full bg-white text-ink-3 ring-1 ring-inset ring-line transition hover:text-ink hover:ring-stone-300"
      aria-label={unread ? `الإشعارات: ${unread} غير مقروء` : "الإشعارات"}
    >
      <Bell className="h-5 w-5" strokeWidth={1.8} />
      {unread > 0 && (
        <span className="tabular absolute -left-1 -top-1 grid h-[18px] min-w-[18px] place-items-center rounded-full bg-dawn-400 px-1 text-[10.5px] font-bold text-ink ring-2 ring-stone">
          {unread > 99 ? "99+" : unread}
        </span>
      )}
    </Link>
  );
}
