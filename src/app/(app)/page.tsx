// الرئيسية: «ما المطلوب مني الآن؟» حسب الدور
import Link from "next/link";
import { and, count, desc, eq, inArray, isNull, sql } from "drizzle-orm";
import { db, schema as s } from "@/db";
import { requireUser } from "@/lib/auth";
import { ROLE_LABELS } from "@/lib/rbac";
import { dateTime } from "@/lib/format";
import { Card, Empty, PageHeader } from "@/components/ui";

type Task = { label: string; count: number; href: string };

async function n(q: Promise<{ n: number }[]>) {
  return (await q)[0]?.n ?? 0;
}

export default async function Home() {
  const user = await requireUser();
  const tasks: Task[] = [];
  const dept = user.departmentId ?? -1;
  const branch = user.branchId ?? -1;

  switch (user.role) {
    case "HR":
      tasks.push(
        { label: "طلبات عهد جديدة بانتظار الاعتماد", href: "/custody?status=NEW", count: await n(db.select({ n: count() }).from(s.custodies).where(eq(s.custodies.status, "NEW"))) },
        { label: "عهد معتمدة بانتظار التسليم", href: "/custody?status=HR_APPROVED", count: await n(db.select({ n: count() }).from(s.custodies).where(eq(s.custodies.status, "HR_APPROVED"))) },
        { label: "عهد مُرجعة بانتظار الإغلاق", href: "/custody?status=RETURNED", count: await n(db.select({ n: count() }).from(s.custodies).where(eq(s.custodies.status, "RETURNED"))) },
      );
      break;
    case "DEPT_MANAGER":
      tasks.push(
        {
          label: "استثناءات ميزانية بانتظار اعتمادك", href: "/budgets/exceptions",
          count: await n(db.select({ n: count() }).from(s.budgetExceptions)
            .innerJoin(s.budgetItems, eq(s.budgetItems.id, s.budgetExceptions.itemId))
            .innerJoin(s.budgets, eq(s.budgets.id, s.budgetItems.budgetId))
            .where(and(eq(s.budgetExceptions.status, "PENDING_MANAGER"), eq(s.budgets.departmentId, dept)))),
        },
        { label: "طلبات تطوير بانتظار اعتمادك", href: "/dev-requests", count: await n(db.select({ n: count() }).from(s.devRequests).where(and(eq(s.devRequests.status, "PENDING_MANAGER"), eq(s.devRequests.departmentId, dept)))) },
        { label: "طلبات عهد لقسمك قيد المعالجة", href: "/custody", count: await n(db.select({ n: count() }).from(s.custodies).where(and(eq(s.custodies.departmentId, dept), inArray(s.custodies.status, ["NEW", "HR_APPROVED"])))) },
      );
      break;
    case "FINANCE":
      tasks.push(
        { label: "استثناءات بانتظار المالية", href: "/budgets/exceptions", count: await n(db.select({ n: count() }).from(s.budgetExceptions).where(eq(s.budgetExceptions.status, "PENDING_FINANCE"))) },
        { label: "طلبات ميزانية السنة القادمة", href: "/budgets/plans", count: await n(db.select({ n: count() }).from(s.budgetPlans).where(eq(s.budgetPlans.status, "SUBMITTED"))) },
      );
      break;
    case "ADMIN":
      tasks.push(
        { label: "استثناءات بانتظار اعتماد الإدارة", href: "/budgets/exceptions", count: await n(db.select({ n: count() }).from(s.budgetExceptions).where(eq(s.budgetExceptions.status, "PENDING_ADMIN"))) },
        { label: "طلبات تطوير بانتظار مدير التقنية", href: "/dev-requests", count: await n(db.select({ n: count() }).from(s.devRequests).where(eq(s.devRequests.status, "PENDING_TECH"))) },
        { label: "عهد جديدة", href: "/custody?status=NEW", count: await n(db.select({ n: count() }).from(s.custodies).where(eq(s.custodies.status, "NEW"))) },
      );
      break;
    case "OPERATIONS":
      tasks.push(
        { label: "تذاكر مفتوحة / قيد المعالجة", href: "/crm", count: await n(db.select({ n: count() }).from(s.tickets).where(inArray(s.tickets.status, ["OPEN", "IN_PROGRESS"]))) },
        { label: "ردود فروع بانتظار الإغلاق", href: "/crm/actions", count: await n(db.select({ n: count() }).from(s.operationalActions).where(eq(s.operationalActions.status, "BRANCH_RESPONDED"))) },
        {
          label: "تذاكر مغلقة بتعويض بلا إجراء تشغيلي", href: "/crm?needsAction=1",
          count: await n(db.select({ n: count() }).from(s.tickets)
            .leftJoin(s.operationalActions, eq(s.operationalActions.ticketId, s.tickets.id))
            .where(and(eq(s.tickets.status, "CLOSED"), isNull(s.operationalActions.id),
              sql`exists (select 1 from ${s.compensations} where ${s.compensations.ticketId} = ${s.tickets.id})`))),
        },
      );
      break;
    case "BRANCH_MANAGER":
      tasks.push(
        { label: "إجراءات تشغيلية بانتظار ردك", href: "/crm/actions", count: await n(db.select({ n: count() }).from(s.operationalActions).where(and(eq(s.operationalActions.status, "SENT_TO_BRANCH"), eq(s.operationalActions.branchId, branch)))) },
        { label: "تذاكر مفتوحة في فرعك", href: "/crm", count: await n(db.select({ n: count() }).from(s.tickets).where(and(eq(s.tickets.branchId, branch), inArray(s.tickets.status, ["OPEN", "IN_PROGRESS"])))) },
      );
      break;
  }

  const notes = await db.query.notifications.findMany({
    where: eq(s.notifications.userId, user.id),
    orderBy: desc(s.notifications.createdAt),
    limit: 6,
  });

  return (
    <>
      <PageHeader title={`أهلاً ${user.name.split(" ")[0]} 👋`} subtitle={`${ROLE_LABELS[user.role]}${user.branchName ? ` — ${user.branchName}` : user.departmentName ? ` — ${user.departmentName}` : ""}`} />
      <h2 className="mb-3 text-sm font-semibold text-stone-500">مهامك الآن</h2>
      <div className="mb-8 grid gap-3 sm:grid-cols-2 lg:grid-cols-3">
        {tasks.map((t) => (
          <Link key={t.label} href={t.href} className="card group flex items-center justify-between p-4 transition hover:border-brand-500">
            <span className="text-sm">{t.label}</span>
            <span className={`tabular grid h-10 min-w-10 place-items-center rounded-full px-2 text-lg font-bold ${t.count ? "bg-amber-100 text-amber-800" : "bg-stone-100 text-stone-400"}`}>
              {t.count}
            </span>
          </Link>
        ))}
      </div>
      <Card title="آخر الإشعارات" actions={<Link href="/notifications" className="link text-sm">عرض الكل</Link>}>
        {notes.length ? (
          <ul className="divide-y divide-stone-100">
            {notes.map((x) => (
              <li key={x.id} className="flex items-center justify-between gap-3 py-2.5">
                <Link href={x.link ?? "#"} className={`text-sm hover:text-brand-700 ${x.read ? "text-stone-500" : "font-medium"}`}>
                  {!x.read && <span className="me-2 inline-block h-2 w-2 rounded-full bg-brand-500" />}
                  {x.title}
                </Link>
                <span className="shrink-0 text-xs text-stone-400">{dateTime(x.createdAt)}</span>
              </li>
            ))}
          </ul>
        ) : (
          <Empty>لا توجد إشعارات</Empty>
        )}
      </Card>
    </>
  );
}
