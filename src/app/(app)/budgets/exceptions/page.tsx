import Link from "next/link";
import { asc, desc, inArray } from "drizzle-orm";
import { db, schema as s } from "@/db";
import { pageGuard } from "@/lib/guard";
import { budgetScope } from "@/lib/rbac";
import { EXCEPTION_STATUS } from "@/lib/labels";
import { EXCEPTION_NEXT, isPendingException } from "@/lib/workflows";
import { dateTime, money } from "@/lib/format";
import { Card, Empty, PageHeader, StatusBadge, Stepper, YourTurn } from "@/components/ui";
import { ActionButton } from "@/components/forms";
import { decideException } from "../actions";

export const metadata = { title: "طلبات استثناء الميزانية" };

const STAGES = ["PENDING_MANAGER", "PENDING_FINANCE", "PENDING_ADMIN", "APPROVED"] as const;
const STAGE_LABEL = ["مدير القسم", "المالية", "الإدارة", "معتمد"];

export default async function ExceptionsPage() {
  const user = await pageGuard("budgets");
  // نطاق القسم عبر الميزانية
  const budgetIds = (await db.select({ id: s.budgets.id }).from(s.budgets).where(budgetScope(user))).map((r) => r.id);
  const itemIds = budgetIds.length
    ? (await db.select({ id: s.budgetItems.id }).from(s.budgetItems).where(inArray(s.budgetItems.budgetId, budgetIds))).map((r) => r.id)
    : [];
  const rows = itemIds.length
    ? await db.query.budgetExceptions.findMany({
        where: inArray(s.budgetExceptions.itemId, itemIds),
        with: {
          item: { with: { budget: { with: { department: true } } } },
          requestedBy: true,
          events: { with: { actor: true }, orderBy: asc(s.exceptionEvents.createdAt) },
        },
        orderBy: desc(s.budgetExceptions.createdAt),
      })
    : [];

  // هل المستخدم هو صاحب المرحلة الحالية؟ (للعرض — الخادم يتحقق مجدداً)
  const myTurn = (x: (typeof rows)[number]) => {
    if (!isPendingException(x.status)) return false;
    const st = EXCEPTION_NEXT[x.status];
    if (st.role !== user.role) return false;
    return st.role !== "DEPT_MANAGER" || x.item.budget.departmentId === user.departmentId;
  };
  const mine = rows.filter(myTurn);
  const others = rows.filter((r) => !myTurn(r));

  const renderRow = (x: (typeof rows)[number], actionable: boolean) => {
    const stageIdx = x.status === "REJECTED" ? -1 : STAGES.indexOf(x.status as (typeof STAGES)[number]);
    return (
      <div key={x.id} className={`rounded-xl border p-4 ${actionable ? "border-dawn-400/60 bg-dawn-50/30" : "border-line"}`}>
        <div className="flex flex-wrap items-start justify-between gap-2">
          <div>
            <div className="flex flex-wrap items-center gap-2 font-semibold">#{x.id} — {x.description} {actionable && <YourTurn />}</div>
            <div className="text-sm text-muted">
              <Link href={`/budgets/${x.item.budgetId}`} className="link">{x.item.budget.department.name} {x.item.budget.year}</Link> / {x.item.name} — طلبه {x.requestedBy.name}
            </div>
          </div>
          <div className="text-end">
            <div className="tabular text-lg font-bold">{money(x.amount)}</div>
            <StatusBadge map={EXCEPTION_STATUS} value={x.status} />
          </div>
        </div>
        <p className="mt-3 rounded-lg bg-stone-50 px-3 py-2 text-[13.5px] leading-6">السبب: {x.reason}</p>
        <div className="mt-4">
          <Stepper steps={STAGE_LABEL} current={stageIdx} complete={x.status === "APPROVED"} rejected={x.status === "REJECTED"} />
        </div>
        {x.events.length > 0 && (
          <ul className="mt-3 space-y-1 text-xs text-muted">
            {x.events.map((e) => (
              <li key={e.id}>• {e.toStatus === "REJECTED" ? "رفض" : "اعتماد"}: {e.actor.name} ({dateTime(e.createdAt)}) ← {EXCEPTION_STATUS[e.toStatus][0]}{e.note ? ` — ${e.note}` : ""}</li>
            ))}
          </ul>
        )}
        {actionable && (
          <div className="mt-4 flex flex-wrap gap-2 border-t border-line pt-4">
            <ActionButton action={decideException} fields={{ id: x.id, decision: "approve" }} label="اعتماد" />
            <ActionButton action={decideException} fields={{ id: x.id, decision: "reject" }} label="رفض" tone="danger" requiresNote notePlaceholder="سبب الرفض" />
          </div>
        )}
      </div>
    );
  };

  return (
    <>
      <PageHeader title="طلبات استثناء الميزانية" subtitle="الصرف فوق حد البند يمر بثلاث مراحل اعتماد: مدير القسم ← المالية ← الإدارة" />
      <div className="space-y-6">
        <Card title={`بانتظار اعتمادك (${mine.length})`} description="أنت صاحب المرحلة الحالية في هذه الطلبات">
          <div className="space-y-3">{mine.length ? mine.map((x) => renderRow(x, true)) : <Empty>لا يوجد ما ينتظر اعتمادك</Empty>}</div>
        </Card>
        <Card title="كل الطلبات">
          <div className="space-y-3">{others.length ? others.map((x) => renderRow(x, false)) : <Empty>لا توجد طلبات</Empty>}</div>
        </Card>
      </div>
    </>
  );
}
