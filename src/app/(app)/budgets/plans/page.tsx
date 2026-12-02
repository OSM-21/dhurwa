import { and, desc, eq } from "drizzle-orm";
import { db, schema as s } from "@/db";
import { pageGuard } from "@/lib/guard";
import { hasRole } from "@/lib/rbac";
import { PLAN_STATUS } from "@/lib/labels";
import { date, money } from "@/lib/format";
import { Card, Empty, PageHeader, StatusBadge } from "@/components/ui";
import { ActionButton } from "@/components/forms";
import { decideBudgetPlan } from "../actions";
import { PlanForm } from "./plan-form";

export const metadata = { title: "ميزانية السنة القادمة" };

export default async function PlansPage() {
  const user = await pageGuard("budgets");
  const next = new Date().getFullYear() + 1;
  const where = user.role === "DEPT_MANAGER" ? eq(s.budgetPlans.departmentId, user.departmentId ?? -1) : undefined;
  const plans = await db.query.budgetPlans.findMany({ where, with: { department: true, submittedBy: true }, orderBy: desc(s.budgetPlans.createdAt) });
  const isFin = hasRole(user, "FINANCE", "ADMIN");
  const mine = user.role === "DEPT_MANAGER"
    ? await db.query.budgetPlans.findFirst({ where: and(eq(s.budgetPlans.departmentId, user.departmentId ?? -1), eq(s.budgetPlans.year, next)) })
    : null;

  return (
    <>
      <PageHeader title={`طلبات ميزانية ${next}`} subtitle="كل قسم يقدّم طلب ميزانيته للسنة القادمة، واعتماد المالية ينشئ الميزانية وبنودها تلقائياً" />
      {/* العمود الجانبي يُحجز فقط إذا كان للمستخدم نموذج فيه */}
      <div className={`grid gap-6 ${user.role === "DEPT_MANAGER" ? "xl:grid-cols-[minmax(0,1fr)_420px]" : ""}`}>
        <Card title="الطلبات">
          {plans.length ? (
            <div className="space-y-3">
              {plans.map((p) => {
                const total = p.items.reduce((a, i) => a + Number(i.amount), 0);
                return (
                  <div key={p.id} className="rounded-xl border border-line p-4">
                    <div className="flex flex-wrap items-center justify-between gap-2">
                      <div className="font-semibold">{p.department.name} — {p.year}</div>
                      <StatusBadge map={PLAN_STATUS} value={p.status} />
                    </div>
                    <div className="text-xs text-muted">قدّمه {p.submittedBy.name} — {date(p.createdAt)}</div>
                    <table className="tbl mt-3">
                      <thead><tr><th>البند</th><th>المبلغ</th><th>المبرر</th></tr></thead>
                      <tbody>
                        {p.items.map((i, k) => (
                          <tr key={k}><td>{i.name}</td><td className="tabular whitespace-nowrap">{money(i.amount)}</td><td className="text-stone-600">{i.justification}</td></tr>
                        ))}
                        <tr className="font-semibold"><td>الإجمالي</td><td className="tabular">{money(total)}</td><td /></tr>
                      </tbody>
                    </table>
                    {isFin && p.status === "SUBMITTED" && (
                      <div className="mt-3 flex gap-2">
                        <ActionButton action={decideBudgetPlan} fields={{ id: p.id, decision: "approve" }} label="اعتماد وإنشاء الميزانية" />
                        <ActionButton action={decideBudgetPlan} fields={{ id: p.id, decision: "reject" }} label="رفض" tone="danger" />
                      </div>
                    )}
                  </div>
                );
              })}
            </div>
          ) : <Empty>لا توجد طلبات</Empty>}
        </Card>
        {user.role === "DEPT_MANAGER" && (
          <Card title={`طلب ميزانية ${next} لقسم ${user.departmentName}`} className="h-fit">
            {mine && mine.status !== "REJECTED" ? (
              <p className="text-sm text-stone-600">تم تقديم طلب قسمك لهذه السنة وحالته: <StatusBadge map={PLAN_STATUS} value={mine.status} /></p>
            ) : (
              <PlanForm year={next} />
            )}
          </Card>
        )}
      </div>
    </>
  );
}
