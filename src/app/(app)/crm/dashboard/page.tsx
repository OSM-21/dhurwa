import { notFound } from "next/navigation";
import { pageGuard } from "@/lib/guard";
import { hasRole } from "@/lib/rbac";
import { dashboardStats } from "@/lib/crm-stats";
import { TICKET_TYPE } from "@/lib/labels";
import { money, num } from "@/lib/format";
import { Card, PageHeader, Stat } from "@/components/ui";
import { Bars } from "@/components/bars";
import { AutoRefresh } from "@/components/auto-refresh";

export const metadata = { title: "لوحة مؤشرات خدمة العملاء" };

export default async function CrmDashboard() {
  const user = await pageGuard("crm");
  if (!hasRole(user, "OPERATIONS", "ADMIN")) notFound();
  const d = await dashboardStats();
  return (
    <>
      <PageHeader title="لوحة المؤشرات" subtitle="تتحدث تلقائياً كل 15 ثانية" actions={<AutoRefresh seconds={15} />} />
      <div className="mb-6 grid gap-3 sm:grid-cols-2 lg:grid-cols-4">
        <Stat label="عدد الشكاوى" value={num(d.tickets.total)} hint={`${num(d.tickets.thisMonth)} هذا الشهر`} />
        <Stat label="مفتوحة الآن" value={num(d.tickets.open)} tone="attention" hint={`${num(d.pendingOps)} إجراء تشغيلي غير مغلق`} />
        <Stat label="تعويضات هذا الشهر" value={money(d.compMonth)} />
        <Stat label="متوسط التقييم" value={`${d.avgRating.toFixed(2)} من 5`} hint={`عدد التقييمات: ${num(d.ratingsCount)}`} />
      </div>
      <div className="grid gap-6 lg:grid-cols-2">
        <Card title="التعويضات حسب الفرع">
          <Bars data={d.byBranch.map((b) => ({ label: b.branch, value: b.comp }))} format={money} />
        </Card>
        <Card title="الشكاوى حسب النوع">
          <Bars data={d.byType.map((t) => ({ label: TICKET_TYPE[t.type], value: t.n }))} format={(n) => num(n)} />
        </Card>
        <Card title="ملخص الفروع" className="lg:col-span-2">
          <div className="table-wrap">
            <table className="tbl">
              <thead><tr><th>الفرع</th><th>الشكاوى</th><th className="opt">مفتوحة</th><th>التعويضات</th><th>متوسط التقييم</th></tr></thead>
              <tbody>
                {d.byBranch.map((b) => (
                  <tr key={b.branch}>
                    <td className="font-medium">{b.branch}</td>
                    <td className="tabular">{b.tickets}</td>
                    <td className="opt tabular">{b.open}</td>
                    <td className="tabular">{money(b.comp)}</td>
                    <td className="tabular">{b.avgRating ? `${b.avgRating.toFixed(2)} ★` : "—"}</td>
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
