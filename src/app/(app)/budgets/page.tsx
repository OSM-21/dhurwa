import Link from "next/link";
import { and, asc, desc, eq } from "drizzle-orm";
import { db, schema as s } from "@/db";
import { pageGuard } from "@/lib/guard";
import { budgetScope, hasRole } from "@/lib/rbac";
import { spentByItem } from "@/lib/budget";
import { BUDGET_STATUS } from "@/lib/labels";
import { money } from "@/lib/format";
import { Card, Empty, Field, PageHeader, Progress, Stat, StatusBadge } from "@/components/ui";
import { ActionButton, ActionForm, SubmitButton } from "@/components/forms";
import { SlideOver } from "@/components/slide-over";
import { closeYear, createBudget } from "./actions";

export const metadata = { title: "ميزانيات الأقسام" };

export default async function BudgetsPage({ searchParams }: { searchParams: Promise<{ year?: string }> }) {
  const user = await pageGuard("budgets");
  const thisYear = new Date().getFullYear();
  const year = Number((await searchParams).year) || thisYear;

  const budgets = await db.query.budgets.findMany({
    where: and(budgetScope(user), eq(s.budgets.year, year)),
    with: { department: true, items: true },
    orderBy: asc(s.budgets.departmentId),
  });
  const spent = await spentByItem(budgets.flatMap((b) => b.items.map((i) => i.id)));
  const rows = budgets.map((b) => {
    const approved = b.items.reduce((a, i) => a + i.approvedAmount, 0);
    const used = b.items.reduce((a, i) => a + (spent.get(i.id) ?? 0), 0);
    const overItems = b.items.filter((i) => (spent.get(i.id) ?? 0) >= i.approvedAmount * 0.9).length;
    return { ...b, approved, used, overItems };
  });
  const tot = rows.reduce((a, r) => ({ approved: a.approved + r.approved, used: a.used + r.used }), { approved: 0, used: 0 });

  const years = (await db.selectDistinct({ y: s.budgets.year }).from(s.budgets).where(budgetScope(user)).orderBy(desc(s.budgets.year))).map(
    (r) => r.y,
  );
  if (!years.includes(thisYear)) years.unshift(thisYear);
  const isFin = hasRole(user, "FINANCE", "ADMIN");
  const departments = isFin ? await db.query.departments.findMany({ orderBy: asc(s.departments.name) }) : [];

  return (
    <>
      <PageHeader
        title="ميزانيات الأقسام"
        subtitle={user.role === "DEPT_MANAGER" ? `ميزانية قسم ${user.departmentName}` : "الميزانية السنوية لكل قسم مقسمة إلى بنود"}
        actions={
          <>
            <form className="flex gap-2">
              <select name="year" aria-label="السنة" defaultValue={year} className="input w-32">
                {years.map((y) => (
                  <option key={y} value={y}>
                    {y}
                  </option>
                ))}
              </select>
              <button className="btn-ghost">عرض</button>
            </form>
            {isFin && rows.some((r) => r.status === "OPEN") && (
              <ActionButton
                action={closeYear}
                fields={{ year }}
                label={`إقفال سنة ${year}`}
                tone="danger"
                confirm={`تأكيد إقفال كل ميزانيات ${year}؟ الميزانيات التي عليها استثناءات معلقة لن تُقفل.`}
              />
            )}
            {isFin && (
              <SlideOver label="ميزانية جديدة" title="ميزانية جديدة" description="أنشئ الميزانية ثم أضف بنودها من صفحتها">
                <ActionForm action={createBudget}>
                  <Field label="القسم">
                    <select name="departmentId" required className="input" defaultValue="">
                      <option value="" disabled>
                        اختر...
                      </option>
                      {departments.map((d) => (
                        <option key={d.id} value={d.id}>
                          {d.name}
                        </option>
                      ))}
                    </select>
                  </Field>
                  <Field label="السنة">
                    <input name="year" type="number" defaultValue={year} required className="input" />
                  </Field>
                  <SubmitButton>إنشاء</SubmitButton>
                </ActionForm>
              </SlideOver>
            )}
          </>
        }
      />
      <div className="mb-6 grid gap-3 sm:grid-cols-3">
        <Stat label={`المعتمد ${year}`} value={money(tot.approved)} />
        <Stat
          label="المصروف"
          value={money(tot.used)}
          hint={tot.approved ? `${((tot.used / tot.approved) * 100).toFixed(1)}% من المعتمد` : undefined}
        />
        <Stat label="المتبقي" value={money(tot.approved - tot.used)} />
      </div>

      <div>
        <Card>
          {rows.length ? (
            <div className="table-wrap">
              <table className="tbl">
                <thead>
                  <tr>
                    <th>القسم</th>
                    <th className="opt">البنود</th>
                    <th className="opt">المعتمد</th>
                    <th className="opt">المصروف</th>
                    <th>المتبقي</th>
                    <th className="w-40">الاستهلاك</th>
                    <th>الحالة</th>
                  </tr>
                </thead>
                <tbody>
                  {rows.map((r) => (
                    <tr key={r.id}>
                      <td>
                        <Link href={`/budgets/${r.id}`} className="link whitespace-nowrap">
                          {r.department.name}
                        </Link>
                        {r.overItems > 0 && (
                          <div className="mt-0.5 whitespace-nowrap text-xs text-dawn-800">
                            {r.overItems === 1 ? "بند قارب حدّه" : `${r.overItems} بنود قاربت حدّها`}
                          </div>
                        )}
                      </td>
                      <td className="opt tabular">{r.items.length}</td>
                      <td className="opt tabular whitespace-nowrap">{money(r.approved)}</td>
                      <td className="opt tabular whitespace-nowrap">{money(r.used)}</td>
                      <td className="tabular whitespace-nowrap font-medium">{money(r.approved - r.used)}</td>
                      <td className="min-w-[150px]">
                        <Progress value={r.used} max={r.approved} />
                      </td>
                      <td>
                        <StatusBadge map={BUDGET_STATUS} value={r.status} />
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          ) : (
            <Empty>لا توجد ميزانيات لسنة {year}</Empty>
          )}
        </Card>
      </div>
    </>
  );
}
