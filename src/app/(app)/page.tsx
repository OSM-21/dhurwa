// الرئيسية: ما الذي ينتظرك الآن؟
import Link from "next/link";
import { desc, eq } from "drizzle-orm";
import { ArrowLeft, CheckCircle2 } from "lucide-react";
import { db, schema as s } from "@/db";
import { requireUser } from "@/lib/auth";
import { ROLE_LABELS } from "@/lib/rbac";
import { getTasks } from "@/lib/tasks";
import { dateTime } from "@/lib/format";
import { Card, Empty } from "@/components/ui";

function greeting() {
  const h = Number(new Intl.DateTimeFormat("en-US", { hour: "numeric", hour12: false, timeZone: "Asia/Riyadh" }).format(new Date()));
  return h >= 5 && h < 12 ? "صباح الخير" : "مساء الخير";
}

export default async function Home() {
  const user = await requireUser();
  const tasks = await getTasks(user);
  const mine = tasks.filter((t) => t.mine);
  const follow = tasks.filter((t) => !t.mine);
  const waiting = mine.reduce((a, t) => a + t.count, 0);
  const notes = await db.query.notifications.findMany({ where: eq(s.notifications.userId, user.id), orderBy: desc(s.notifications.createdAt), limit: 6 });
  const today = new Intl.DateTimeFormat("ar-SA-u-nu-latn-ca-gregory", { weekday: "long", day: "numeric", month: "long", timeZone: "Asia/Riyadh" }).format(new Date());

  return (
    <>
      <header className="mb-8">
        <p className="text-[13px] text-muted">{today}</p>
        <h1 className="mt-1 font-display text-[28px] font-bold leading-[1.5]">{greeting()}، {user.name.split(" ")[0]}</h1>
        <p className="mt-1 text-[14px] text-muted">
          {ROLE_LABELS[user.role]}
          {user.branchName ? ` · ${user.branchName}` : user.departmentName && user.departmentName !== ROLE_LABELS[user.role] ? ` · ${user.departmentName}` : ""}
          {" — "}
          {waiting ? <>لديك <b className="text-dawn-800">{waiting}</b> {waiting === 1 ? "مهمة تنتظرك" : "مهام تنتظرك"}</> : "لا شيء ينتظرك الآن"}
        </p>
      </header>

      <div className="grid gap-6 lg:grid-cols-[minmax(0,1.6fr)_minmax(0,1fr)]">
        <div className="space-y-6">
          <section className="card overflow-hidden">
            <h2 className="px-5 pt-4 text-[15px] font-semibold">بانتظارك</h2>
            {mine.length ? (
              <ul className="mt-2">
                {mine.map((t) => (
                  <li key={t.label} className="border-t border-line first:border-t-0">
                    <Link href={t.href} className="group flex items-center gap-4 px-5 py-4 transition hover:bg-stone-50">
                      <span
                        className={`tabular grid h-12 w-12 shrink-0 place-items-center rounded-xl font-display text-xl font-bold ${
                          t.count ? "bg-dawn-50 text-dawn-800 ring-1 ring-inset ring-dawn-100" : "bg-stone-50 text-stone-300"
                        }`}
                      >
                        {t.count}
                      </span>
                      <span className="min-w-0 flex-1">
                        <span className={`block text-[14.5px] font-semibold ${t.count ? "text-ink" : "text-stone-400"}`}>{t.label}</span>
                        <span className="block text-[13px] text-muted">{t.count ? t.hint : "لا شيء معلق"}</span>
                      </span>
                      <ArrowLeft className="h-4 w-4 shrink-0 text-stone-300 transition group-hover:-translate-x-1 group-hover:text-brand-600" />
                    </Link>
                  </li>
                ))}
              </ul>
            ) : (
              <div className="p-5"><Empty>لا توجد مهام لدورك.</Empty></div>
            )}
          </section>

          {follow.length > 0 && (
            <section>
              <h2 className="mb-3 text-[13px] font-semibold text-muted">للمتابعة</h2>
              <div className="grid gap-3 sm:grid-cols-2">
                {follow.map((t) => (
                  <Link key={t.label} href={t.href} className="card flex items-center justify-between gap-3 px-5 py-4 transition hover:border-stone-300">
                    <span>
                      <span className="block text-sm font-medium">{t.label}</span>
                      <span className="block text-xs text-muted">{t.hint}</span>
                    </span>
                    <span className="tabular font-display text-xl font-bold text-ink-3">{t.count}</span>
                  </Link>
                ))}
              </div>
            </section>
          )}
        </div>

        <Card title="آخر الإشعارات" actions={<Link href="/notifications" className="link text-[13px]">كل الإشعارات</Link>} className="h-fit">
          {notes.length ? (
            <ul className="-mx-1 space-y-1">
              {notes.map((x) => (
                <li key={x.id}>
                  {/* <a> وليس Link: حتى لا يُحمَّل الرابط مسبقاً فيُعلَّم الإشعار مقروءاً بمجرد ظهوره */}
                  <a href={`/notifications/open/${x.id}`} className="flex gap-3 rounded-lg px-1 py-2 transition hover:bg-stone-50">
                    <span className={`mt-2 h-2 w-2 shrink-0 rounded-full ${x.read ? "bg-stone-200" : "bg-brand-500"}`} aria-label={x.read ? "مقروء" : "غير مقروء"} />
                    <span className="min-w-0">
                      <span className={`block text-[13.5px] leading-6 ${x.read ? "text-muted" : "font-medium text-ink"}`}>{x.title}</span>
                      <span className="block text-xs text-stone-400">{dateTime(x.createdAt)}</span>
                    </span>
                  </a>
                </li>
              ))}
            </ul>
          ) : (
            <div className="flex flex-col items-center gap-2 py-8 text-center text-[13px] text-muted">
              <CheckCircle2 className="h-6 w-6 text-brand-500" />
              لا إشعارات جديدة
            </div>
          )}
        </Card>
      </div>
    </>
  );
}
