import Link from "next/link";
import { and, asc, desc, eq, ilike, or, sql, type SQL } from "drizzle-orm";
import { db, schema as s } from "@/db";
import { pageGuard } from "@/lib/guard";
import { hasRole, ticketScope } from "@/lib/rbac";
import { TICKET_STATUS, TICKET_TYPE } from "@/lib/labels";
import { date, money } from "@/lib/format";
import { Badge, Card, Empty, Field, PageHeader, StatusBadge } from "@/components/ui";
import { ActionForm, SubmitButton } from "@/components/forms";
import { SlideOver } from "@/components/slide-over";
import { createTicket } from "./actions";

export const metadata = { title: "تذاكر خدمة العملاء" };

type SP = Promise<{ status?: string; branch?: string; type?: string; q?: string; needsAction?: string }>;

export default async function TicketsPage({ searchParams }: { searchParams: SP }) {
  const user = await pageGuard("crm");
  const sp = await searchParams;
  const where: (SQL | undefined)[] = [ticketScope(user)];
  if (sp.status && sp.status in TICKET_STATUS) where.push(eq(s.tickets.status, sp.status as never));
  if (sp.branch) where.push(eq(s.tickets.branchId, Number(sp.branch)));
  if (sp.type && sp.type in TICKET_TYPE) where.push(eq(s.tickets.type, sp.type as never));
  if (sp.q) where.push(or(ilike(s.tickets.orderNumber, `%${sp.q}%`), ilike(s.tickets.description, `%${sp.q}%`)));
  if (sp.needsAction) {
    where.push(eq(s.tickets.status, "CLOSED"));
    where.push(sql`exists (select 1 from ${s.compensations} where ${s.compensations.ticketId} = ${s.tickets.id})`);
    where.push(sql`not exists (select 1 from ${s.operationalActions} where ${s.operationalActions.ticketId} = ${s.tickets.id})`);
  }

  const rows = await db
    .select({
      t: s.tickets,
      customer: s.customers.name,
      branch: s.branches.name,
      comp: sql<string>`(select coalesce(sum(${s.compensations.value}),0) from ${s.compensations} where ${s.compensations.ticketId} = ${s.tickets.id})`,
      rating: sql<number | null>`(select min(${s.ratings.score}) from ${s.ratings} where ${s.ratings.ticketId} = ${s.tickets.id})`,
      ops: s.operationalActions.status,
    })
    .from(s.tickets)
    .innerJoin(s.customers, eq(s.customers.id, s.tickets.customerId))
    .innerJoin(s.branches, eq(s.branches.id, s.tickets.branchId))
    .leftJoin(s.operationalActions, eq(s.operationalActions.ticketId, s.tickets.id))
    .where(and(...where))
    .orderBy(desc(s.tickets.createdAt))
    .limit(200);

  const isOps = hasRole(user, "OPERATIONS", "ADMIN");
  const branches = await db.query.branches.findMany({ orderBy: asc(s.branches.name) });

  return (
    <>
      <PageHeader
        title="تذاكر الشكاوى"
        subtitle={user.role === "BRANCH_MANAGER" ? `تذاكر ${user.branchName}` : "كل شكاوى العملاء مع التعويضات والتقييمات"}
        actions={
          isOps && (
            <SlideOver label="تذكرة جديدة" title="تذكرة شكوى جديدة" description="أي تقييم سابق بنفس رقم الطلب يُربط بها تلقائياً">
              <ActionForm action={createTicket}>
                <Field label="اسم العميل">
                  <input name="customerName" required className="input" />
                </Field>
                <Field label="الجوال">
                  <input name="phone" required placeholder="05xxxxxxxx" dir="ltr" className="input text-left" />
                </Field>
                <Field label="الفرع">
                  <select name="branchId" required className="input" defaultValue="">
                    <option value="" disabled>
                      اختر...
                    </option>
                    {branches.map((b) => (
                      <option key={b.id} value={b.id}>
                        {b.name} — {b.city}
                      </option>
                    ))}
                  </select>
                </Field>
                <Field label="رقم الطلب">
                  <input name="orderNumber" required placeholder="ORD-12345" dir="ltr" className="input text-left" />
                </Field>
                <Field label="نوع الشكوى">
                  <select name="type" required className="input" defaultValue="">
                    <option value="" disabled>
                      اختر...
                    </option>
                    {Object.entries(TICKET_TYPE).map(([k, l]) => (
                      <option key={k} value={k}>
                        {l}
                      </option>
                    ))}
                  </select>
                </Field>
                <Field label="التفاصيل">
                  <textarea name="description" required rows={3} className="input" />
                </Field>
                <SubmitButton>إنشاء التذكرة</SubmitButton>
              </ActionForm>
            </SlideOver>
          )
        }
      />
      <div>
        <Card>
          <form className="mb-4 grid gap-2 sm:grid-cols-5">
            <input name="q" aria-label="بحث" defaultValue={sp.q} placeholder="رقم الطلب أو نص..." className="input" dir="auto" />
            <select name="status" aria-label="تصفية بالحالة" defaultValue={sp.status ?? ""} className="input">
              <option value="">كل الحالات</option>
              {Object.entries(TICKET_STATUS).map(([k, [l]]) => (
                <option key={k} value={k}>
                  {l}
                </option>
              ))}
            </select>
            {isOps && (
              <select name="branch" aria-label="تصفية بالفرع" defaultValue={sp.branch ?? ""} className="input">
                <option value="">كل الفروع</option>
                {branches.map((b) => (
                  <option key={b.id} value={b.id}>
                    {b.name}
                  </option>
                ))}
              </select>
            )}
            <select name="type" aria-label="النوع" defaultValue={sp.type ?? ""} className="input">
              <option value="">كل الأنواع</option>
              {Object.entries(TICKET_TYPE).map(([k, l]) => (
                <option key={k} value={k}>
                  {l}
                </option>
              ))}
            </select>
            <div className="flex gap-2">
              <button className="btn-primary flex-1">تصفية</button>
              <Link href="/crm" className="btn-ghost">
                مسح
              </Link>
            </div>
          </form>
          {sp.needsAction && (
            <div className="mb-3">
              <Badge tone="amber">تذاكر مغلقة فيها تعويض ولم يُرفع لها إجراء تشغيلي</Badge>
            </div>
          )}
          {rows.length ? (
            <div className="table-wrap">
              <table className="tbl">
                <thead>
                  <tr>
                    <th className="opt">#</th>
                    <th>العميل / الطلب</th>
                    <th className="opt">الفرع</th>
                    <th className="opt">النوع</th>
                    <th>التعويض</th>
                    <th className="opt">التقييم</th>
                    <th>الحالة</th>
                    <th className="opt">التاريخ</th>
                  </tr>
                </thead>
                <tbody>
                  {rows.map(({ t, customer, branch, comp, rating, ops }) => (
                    <tr key={t.id}>
                      <td className="opt">
                        <Link href={`/crm/${t.id}`} className="link tabular">
                          {t.id}
                        </Link>
                      </td>
                      <td>
                        <Link href={`/crm/${t.id}`} className="font-medium hover:text-brand-700">
                          {customer}
                        </Link>
                        <div className="tabular text-xs text-muted" dir="ltr">
                          {t.orderNumber}
                        </div>
                      </td>
                      <td className="opt whitespace-nowrap">{branch}</td>
                      <td className="opt whitespace-nowrap">{TICKET_TYPE[t.type]}</td>
                      <td className="tabular whitespace-nowrap">{Number(comp) ? money(comp) : "—"}</td>
                      <td className="opt whitespace-nowrap">
                        {rating ? (
                          <span className="tabular text-dawn-600">
                            ★ <span className="text-ink">{rating}</span>
                          </span>
                        ) : (
                          "—"
                        )}
                      </td>
                      <td>
                        <StatusBadge map={TICKET_STATUS} value={t.status} />
                        {ops && <div className="mt-1 text-xs text-violet-700">إجراء تشغيلي</div>}
                      </td>
                      <td className="opt tabular whitespace-nowrap text-xs text-muted">{date(t.createdAt)}</td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          ) : (
            <Empty>لا توجد تذاكر</Empty>
          )}
        </Card>
      </div>
    </>
  );
}
