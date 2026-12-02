import { notFound } from "next/navigation";
import { pageGuard } from "@/lib/guard";
import { hasRole } from "@/lib/rbac";
import { monthlyCompensations } from "@/lib/crm-stats";
import { money, month, num } from "@/lib/format";
import { Card, Empty, PageHeader, Stat } from "@/components/ui";
import { Bars } from "@/components/bars";

export const metadata = { title: "التعويضات الشهرية" };

export default async function CompensationsPage() {
  const user = await pageGuard("crm");
  if (!hasRole(user, "OPERATIONS", "ADMIN")) notFound();
  const rows = await monthlyCompensations();
  const current = rows[0];
  const nowKey = new Date().toISOString().slice(0, 7);
  const thisMonth = current?.month === nowKey ? current : null;
  const year = rows.reduce((a, r) => a + Number(r.total), 0);

  return (
    <>
      <PageHeader title="إجمالي التعويضات الشهرية" subtitle="مجموع التعويضات المرتبطة بتذاكر الشكاوى — آخر 12 شهراً" />
      <div className="mb-6 grid gap-3 sm:grid-cols-3">
        <Stat label="تعويضات هذا الشهر" value={money(thisMonth?.total ?? 0)} hint={`${num(thisMonth?.count ?? 0)} تعويض`} />
        <Stat label="آخر 12 شهراً" value={money(year)} />
        <Stat label="متوسط شهري" value={money(rows.length ? year / rows.length : 0)} />
      </div>
      <div className="space-y-6">
        <Card title="حسب الشهر">
          {rows.length ? <Bars data={[...rows].reverse().map((r) => ({ label: month(`${r.month}-15`), value: Number(r.total) }))} format={money} /> : <Empty>لا توجد بيانات</Empty>}
        </Card>
        <Card title="التفاصيل">
          <div className="table-wrap">
            <table className="tbl">
              <thead><tr><th>الشهر</th><th>العدد</th><th className="opt">استرجاع</th><th className="opt">كوبون</th><th className="opt">صنف مجاني</th><th>الإجمالي</th></tr></thead>
              <tbody>
                {rows.map((r) => (
                  <tr key={r.month}>
                    <td className="whitespace-nowrap">{month(`${r.month}-15`)}</td>
                    <td className="tabular">{r.count}</td>
                    <td className="opt tabular whitespace-nowrap">{money(r.refund)}</td>
                    <td className="opt tabular whitespace-nowrap">{money(r.coupon)}</td>
                    <td className="opt tabular whitespace-nowrap">{money(r.freeItem)}</td>
                    <td className="tabular whitespace-nowrap font-semibold">{money(r.total)}</td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </Card>
      </div>
    </>
  );
}
