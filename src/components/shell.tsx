"use client";
// الهيكل العام: شريط جانبي على الشاشات الكبيرة، وقائمة منسدلة على الجوال
import Link from "next/link";
import { usePathname } from "next/navigation";
import { useState } from "react";
import { Logo } from "./logo";

export type NavItem = { href: string; label: string; icon: string; children?: { href: string; label: string }[] };

export function Shell({
  nav,
  user,
  unread,
  logout,
  children,
}: {
  nav: NavItem[];
  user: { name: string; roleLabel: string; scope: string | null };
  unread: number;
  logout: () => Promise<void>;
  children: React.ReactNode;
}) {
  const path = usePathname();
  const [open, setOpen] = useState(false);
  const active = (href: string) => (href === "/" ? path === "/" : path === href || path.startsWith(href + "/"));

  const links = (
    <nav className="space-y-1">
      {nav.map((n) => (
        <div key={n.href}>
          <Link
            href={n.href}
            onClick={() => setOpen(false)}
            className={`flex items-center gap-3 rounded-lg px-3 py-2 text-sm font-medium transition ${
              active(n.href) ? "bg-brand-600 text-white" : "text-stone-700 hover:bg-stone-100"
            }`}
          >
            <span className="w-5 text-center" aria-hidden>{n.icon}</span>
            {n.label}
          </Link>
          {n.children && active(n.href) && (
            <div className="mt-1 space-y-0.5 border-s-2 border-brand-100 ms-5 ps-3">
              {n.children.map((c) => (
                <Link
                  key={c.href}
                  href={c.href}
                  onClick={() => setOpen(false)}
                  className={`block rounded-md px-2 py-1.5 text-sm ${path === c.href ? "font-semibold text-brand-700" : "text-stone-600 hover:text-brand-700"}`}
                >
                  {c.label}
                </Link>
              ))}
            </div>
          )}
        </div>
      ))}
    </nav>
  );

  const userBox = (
    <div className="border-t border-stone-200 pt-4">
      <div className="text-sm font-semibold">{user.name}</div>
      <div className="text-xs text-stone-500">
        {user.roleLabel}
        {user.scope ? ` — ${user.scope}` : ""}
      </div>
      <form action={logout} className="mt-3">
        <button className="btn-ghost w-full">تسجيل الخروج</button>
      </form>
    </div>
  );

  return (
    <div className="min-h-screen lg:flex">
      {/* الشريط الجانبي (كمبيوتر) */}
      <aside className="sticky top-0 hidden h-screen w-64 shrink-0 flex-col justify-between border-e border-stone-200 bg-white p-4 lg:flex">
        <div className="space-y-6 overflow-y-auto">
          <Link href="/"><Logo /></Link>
          {links}
        </div>
        {userBox}
      </aside>

      {/* الشريط العلوي (جوال) */}
      <header className="sticky top-0 z-30 flex items-center justify-between border-b border-stone-200 bg-white px-4 py-3 lg:hidden">
        <button className="btn-ghost px-3" onClick={() => setOpen(true)} aria-label="القائمة">☰</button>
        <Link href="/"><Logo /></Link>
        <Bell unread={unread} />
      </header>
      {open && (
        <div className="fixed inset-0 z-40 lg:hidden">
          <div className="absolute inset-0 bg-black/30" onClick={() => setOpen(false)} />
          <div className="absolute inset-y-0 right-0 flex w-72 flex-col justify-between overflow-y-auto bg-white p-4">
            <div className="space-y-6">
              <div className="flex items-center justify-between">
                <Logo />
                <button className="btn-ghost px-3" onClick={() => setOpen(false)} aria-label="إغلاق">✕</button>
              </div>
              {links}
            </div>
            {userBox}
          </div>
        </div>
      )}

      <div className="min-w-0 flex-1">
        <div className="hidden justify-end px-8 pt-5 lg:flex">
          <Bell unread={unread} />
        </div>
        <main className="mx-auto max-w-7xl p-4 sm:p-6 lg:px-8 lg:pt-2">{children}</main>
      </div>
    </div>
  );
}

function Bell({ unread }: { unread: number }) {
  return (
    <Link href="/notifications" className="relative rounded-full p-2 hover:bg-stone-100" aria-label="الإشعارات">
      <svg width="22" height="22" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.8">
        <path d="M18 8a6 6 0 1 0-12 0c0 7-3 9-3 9h18s-3-2-3-9M13.7 21a2 2 0 0 1-3.4 0" />
      </svg>
      {unread > 0 && (
        <span className="absolute -top-0.5 -left-0.5 grid h-5 min-w-5 place-items-center rounded-full bg-red-600 px-1 text-[11px] font-bold text-white">
          {unread > 99 ? "99+" : unread}
        </span>
      )}
    </Link>
  );
}
