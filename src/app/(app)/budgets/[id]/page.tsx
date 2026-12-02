import Link from "next/link";
import { and, asc, desc, eq, inArray } from "drizzle-orm";
import { notFound } from "next/navigation";
import { db, schema as s } from "@/db";
import { pageGuard } from "@/lib/guard";
import { budgetScope, hasRole } from "@/lib/rbac";
import { spentByItem } from "@/lib/budget";
import { BUDGET_STATUS, EXCEPTION_STATUS } from "@/lib/labels";
import { date, money } from "@/lib/format";
import { Card, Empty, Field, PageHeader, Progress, StatusBadge } from "@/components/ui";
import { ActionButton, ActionForm, SubmitButton } from "@/components/forms";
import { addBudgetItem, closeBudget, createExpense, requestException } from "../actions";

export default async function BudgetDetail({ params }: { params: Promise<{ id: string }> }) {
  const user = await pageGuard("budgets");
  const id = Number((await params).id);
  if (!Number.isInteger(id)) notFound();
  const b = await db.query.budgets.findFirst({
    where: and(eq(s.budgets.id, id), budgetScope(user)),
    with: { department: true, items: { orderBy: asc(s.budgetItems.id) } },
  });
  if (!b) notFound();

  const itemIds = b.items.map((i) => i.id);
  const spent = await spentByItem(itemIds);
  const expenses = itemIds.length
    ? await db.query.expenses.findMany({ where: inArray(s.expenses.itemId, itemIds), with: { item: true, createdBy: true }, orderBy: desc(s.expenses.spentAt), limit: 50 })
    : [];
  const exceptions = itemIds.length
    ? await db.query.budgetExceptions.findMany({ where: inArray(s.budgetExceptions.itemId, itemIds), with: { item: true }, orderBy: desc(s.budgetExceptions.createdAt) })
    : [];

  const open = b.status === "OPEN";
  const isFin = hasRole(user, "FINANCE", "ADMIN");
  const canSpend = open && hasRole(user, "FINANCE", "ADMIN", "DEPT_MANAGER");
  const totals = b.items.reduce((a, i) => ({ ap: a.ap + i.approvedAmount, sp: a.sp + (spent.get(i.id) ?? 0) }), { ap: 0, sp: 0 });
  const itemOptions = b.items.map((i) => (
    <option key={i.id} value={i.id}>
      {i.name} — المتبقي {money(i.approvedAmount - (spent.get(i.id) ?? 0))}
    </option>
  ));

  return (
    <>
      <PageHeader
        back={{ href: `/budgets?year=${b.year}`, label: "الميزانيات" }}
        title={`ميزانية ${b.department.name} — ${b.year}`}
        subtitle={<StatusBadge map={BUDGET_STATUS} value={b.status} />}
        actions={isFin && open && <ActionButton action={closeBudget} fields={{ id: b.id }} label="إقفال هذه الميزانية" tone="danger" confirm="بعد الإقفال لا يمكن الصرف. متأكد؟" />}
      />

      <Card title="البنود" className="mb-6">
        {b.items.length ? (
          <div className="table-wrap">
            <table className="tbl">
              <thead><tr><th>البند</th><th className="opt">المعتمد</th><th className="opt">المصروف</th><th>المتبقي</th><th className="w-48">الاستهلاك</th></tr></thead>
              <tbody>
                {b.items.map((i) => {
                  const sp = spent.get(i.id) ?? 0;
                  const rem = i.approvedAmount - sp;
                  return (
                    <tr key={i.id}>
                      <td className="font-medium">{i.name}</td>
                      <td className="opt tabular whitespace-nowrap">{money(i.approvedAmount)}</td>
                      <td className="opt tabular whitespace-nowrap">{money(sp)}</td>
                      <td className={`tabular whitespace-nowrap font-semibold ${rem < 0 ? "text-red-600" : rem < i.approvedAmount * 0.1 ? "text-dawn-800" : ""}`}>{money(rem)}</td>
                      <td className="min-w-[160px]"><Progress value={sp} max={i.approvedAmount} /></td>
                    </tr>
                  );
                })}
                <tr className="font-semibold">
                  <td>الإجمالي</td>
                  <td className="opt tabular">{money(totals.ap)}</td>
                  <td className="opt tabular">{money(totals.sp)}</td>
                  <td className="tabular">{money(totals.ap - totals.sp)}</td>
                  <td className="min-w-[160px]"><Progress value={totals.sp} max={totals.ap} /></td>
                </tr>
              </tbody>
            </table>
          </div>
        ) : (
          <Empty>لا توجد بنود بعد</Empty>
        )}
      </Card>

      <div className="mb-6 grid gap-6 lg:grid-cols-3">
        {canSpend && b.items.length > 0 && (
          <Card variant="side" title="تسجيل مصروف">
            <ActionForm action={createExpense}>
              <Field label="البند"><select name="itemId" required className="input">{itemOptions}</select></Field>
              <Field label="المبلغ"><input name="amount" type="number" step="0.01" min="0.01" required className="input" /></Field>
              <Field label="الوصف"><input name="description" required className="input" /></Field>
              <SubmitButton>تسجيل</SubmitButton>
            </ActionForm>
          </Card>
        )}
        {canSpend && b.items.length > 0 && (
          <Card variant="side" title="طلب استثناء (تجاوز البند)">
            <p className="mb-3 text-xs text-muted">يمر بالاعتماد: مدير القسم ← المالية ← الإدارة، ويُسجّل المصروف تلقائياً بعد الاعتماد النهائي.</p>
            <ActionForm action={requestException}>
              <Field label="البند"><select name="itemId" required className="input">{itemOptions}</select></Field>
              <Field label="المبلغ"><input name="amount" type="number" step="0.01" min="0.01" required className="input" /></Field>
              <Field label="الوصف"><input name="description" required className="input" /></Field>
              <Field label="سبب الاستثناء"><textarea name="reason" required rows={2} className="input" /></Field>
              <SubmitButton>رفع الطلب</SubmitButton>
            </ActionForm>
          </Card>
        )}
        {isFin && open && (
          <Card variant="side" title="إضافة بند">
            <ActionForm action={addBudgetItem}>
              <input type="hidden" name="budgetId" value={b.id} />
              <Field label="اسم البند"><input name="name" required className="input" /></Field>
              <Field label="المبلغ المعتمد"><input name="approvedAmount" type="number" step="0.01" min="0.01" required className="input" /></Field>
              <SubmitButton>إضافة</SubmitButton>
            </ActionForm>
          </Card>
        )}
      </div>

      <div className="grid gap-6 lg:grid-cols-2">
        <Card title="آخر المصروفات">
          {expenses.length ? (
            <div className="table-wrap">
              <table className="tbl">
                <thead><tr><th className="opt">التاريخ</th><th className="opt">البند</th><th>الوصف</th><th>المبلغ</th></tr></thead>
                <tbody>
                  {expenses.map((e) => (
                    <tr key={e.id}>
                      <td className="opt whitespace-nowrap text-muted">{date(e.spentAt)}</td>
                      <td className="opt whitespace-nowrap">{e.item.name}</td>
                      <td>{e.description}{e.exceptionId && <span className="ms-1 text-xs text-violet-700">(استثناء)</span>}<div className="text-xs text-stone-400">{e.createdBy.name}</div></td>
                      <td className="tabular whitespace-nowrap">{money(e.amount)}</td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          ) : <Empty>لا توجد مصروفات</Empty>}
        </Card>
        <Card title="طلبات الاستثناء" actions={<Link href="/budgets/exceptions" className="link text-sm">كل الطلبات</Link>}>
          {exceptions.length ? (
            <ul className="divide-y divide-line">
              {exceptions.map((x) => (
                <li key={x.id} className="flex items-center justify-between gap-2 py-2.5 text-sm">
                  <div>
                    <div className="font-medium">{x.description}</div>
                    <div className="text-xs text-muted">{x.item.name} — {money(x.amount)}</div>
                  </div>
                  <StatusBadge map={EXCEPTION_STATUS} value={x.status} />
                </li>
              ))}
            </ul>
          ) : <Empty>لا توجد طلبات</Empty>}
        </Card>
      </div>
    </>
  );
}
