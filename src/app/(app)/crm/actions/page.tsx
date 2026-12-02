import Link from "next/link";
import { desc } from "drizzle-orm";
import { db, schema as s } from "@/db";
import { pageGuard } from "@/lib/guard";
import { opsActionScope } from "@/lib/rbac";
import { OPS_STATUS } from "@/lib/labels";
import { dateTime } from "@/lib/format";
import { Card, Empty, PageHeader, StatusBadge, YourTurn } from "@/components/ui";

export const metadata = { title: "الإجراءات التشغيلية" };

export default async function OpsActionsPage() {
  const user = await pageGuard("crm");
  const rows = await db.query.operationalActions.findMany({
    where: opsActionScope(user),
    with: { ticket: { with: { customer: true } }, branch: true },
    orderBy: desc(s.operationalActions.createdAt),
  });
  const waitingOnMe = (st: string) => (user.role === "BRANCH_MANAGER" ? st === "SENT_TO_BRANCH" : st === "BRANCH_RESPONDED");
  return (
    <>
      <PageHeader title="الإجراءات التشغيلية" subtitle="بعد إغلاق تذكرة فيها تعويض: العمليات ترفع للفرع ← الفرع يكتب السبب والإجراء ← العمليات تغلق" />
      <Card>
        {rows.length ? (
          <div className="table-wrap">
            <table className="tbl">
              <thead><tr><th>التذكرة</th><th className="opt">الفرع</th><th>المطلوب</th><th>الحالة</th><th className="opt">التاريخ</th></tr></thead>
              <tbody>
                {rows.map((a) => (
                  <tr key={a.id} className={waitingOnMe(a.status) ? "bg-dawn-50/40" : ""}>
                    <td>
                      <Link href={`/crm/${a.ticketId}`} className="link">#{a.ticketId}</Link>
                      <div className="text-xs text-muted" dir="ltr">{a.ticket.orderNumber}</div>
                    </td>
                    <td className="opt whitespace-nowrap">{a.branch.name}</td>
                    <td className="max-w-md">{a.request.split("\n")[0]}</td>
                    <td>
                      <StatusBadge map={OPS_STATUS} value={a.status} />
                      {waitingOnMe(a.status) && <div className="mt-1.5"><YourTurn /></div>}
                    </td>
                    <td className="opt whitespace-nowrap text-xs text-muted">{dateTime(a.createdAt)}</td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        ) : <Empty>لا توجد إجراءات</Empty>}
      </Card>
    </>
  );
}
