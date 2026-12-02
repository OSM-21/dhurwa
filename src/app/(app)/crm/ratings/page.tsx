import Link from "next/link";
import { and, asc, desc, eq, gte } from "drizzle-orm";
import { db, schema as s } from "@/db";
import { pageGuard } from "@/lib/guard";
import { hasRole, ratingScope } from "@/lib/rbac";
import { RATING_SOURCE } from "@/lib/labels";
import { matchReview, type Candidate } from "@/lib/crm-match";
import { date } from "@/lib/format";
import { Badge, Card, Empty, Field, PageHeader } from "@/components/ui";
import { ActionButton, ActionForm, SubmitButton } from "@/components/forms";
import { SlideOver } from "@/components/slide-over";
import { addRating, linkRating } from "../actions";

export const metadata = { title: "تقييمات العملاء" };

export default async function RatingsPage() {
  const user = await pageGuard("crm");
  const isOps = hasRole(user, "OPERATIONS", "ADMIN");
  const rows = await db.query.ratings.findMany({
    where: ratingScope(user),
    with: { branch: true, ticket: true },
    orderBy: desc(s.ratings.createdAt),
    limit: 200,
  });
  const branches = await db.query.branches.findMany({ orderBy: asc(s.branches.name) });

  // اقتراحات الربط لتقييمات Google غير المرتبطة (إضافي)
  const unlinkedGoogle = rows.filter((r) => r.source === "GOOGLE_MAPS" && !r.ticketId);
  let suggestions = new Map<number, { ticketId: number; reason: string; order: string }[]>();
  if (isOps && unlinkedGoogle.length) {
    const since = new Date(Date.now() - 90 * 86400000);
    const cands = await db
      .select({
        id: s.tickets.id,
        orderNumber: s.tickets.orderNumber,
        description: s.tickets.description,
        branchId: s.tickets.branchId,
        customerName: s.customers.name,
      })
      .from(s.tickets)
      .innerJoin(s.customers, eq(s.customers.id, s.tickets.customerId))
      .where(and(gte(s.tickets.createdAt, since)));
    const byId = new Map<number, Candidate>(cands.map((c) => [c.id, c]));
    suggestions = new Map(
      unlinkedGoogle.map((r) => [
        r.id,
        matchReview(r, cands).map((m) => ({ ticketId: m.ticketId, reason: m.reason, order: byId.get(m.ticketId)!.orderNumber })),
      ]),
    );
  }

  const avg = rows.length ? rows.reduce((a, r) => a + r.score, 0) / rows.length : 0;

  return (
    <>
      <PageHeader
        title="تقييمات العملاء"
        subtitle={`تُربط بالتذكرة عن طريق رقم الطلب — المتوسط ${avg.toFixed(2)} من 5 — عدد التقييمات: ${rows.length}`}
        actions={
          isOps && (
            <SlideOver label="إضافة تقييم" title="إضافة تقييم" description="تقييم التطبيق يُربط برقم الطلب، وتقييم Google بالاسم أو النص">
              <ActionForm action={addRating}>
                <Field label="المصدر">
                  <select name="source" className="input" defaultValue="APP">
                    <option value="APP">تطبيق الطلبات (برقم الطلب)</option>
                    <option value="GOOGLE_MAPS">Google Maps (بالاسم/النص)</option>
                  </select>
                </Field>
                <Field label="رقم الطلب" hint="إلزامي لتقييم التطبيق، اختياري لـ Google">
                  <input name="orderNumber" placeholder="ORD-12345" dir="ltr" className="input text-left" />
                </Field>
                <Field label="الفرع">
                  <select name="branchId" required className="input" defaultValue="">
                    <option value="" disabled>
                      اختر...
                    </option>
                    {branches.map((b) => (
                      <option key={b.id} value={b.id}>
                        {b.name}
                      </option>
                    ))}
                  </select>
                </Field>
                <Field label="التقييم">
                  <select name="score" className="input" defaultValue="5">
                    {[5, 4, 3, 2, 1].map((n) => (
                      <option key={n} value={n}>
                        {"★".repeat(n)} ({n})
                      </option>
                    ))}
                  </select>
                </Field>
                <Field label="اسم المقيّم (Google)">
                  <input name="reviewer" className="input" />
                </Field>
                <Field label="التعليق">
                  <textarea name="comment" rows={2} className="input" />
                </Field>
                <SubmitButton>حفظ</SubmitButton>
              </ActionForm>
            </SlideOver>
          )
        }
      />
      <div>
        <Card>
          {rows.length ? (
            <ul className="divide-y divide-line">
              {rows.map((r) => (
                <li key={r.id} className="py-3">
                  <div className="flex flex-wrap items-center justify-between gap-2">
                    <div className="flex items-center gap-2">
                      <span className="text-amber-500">
                        {"★".repeat(r.score)}
                        <span className="text-stone-300">{"★".repeat(5 - r.score)}</span>
                      </span>
                      <Badge tone={r.source === "GOOGLE_MAPS" ? "blue" : "gray"}>{RATING_SOURCE[r.source]}</Badge>
                      <span className="text-sm text-stone-600">{r.branch.name}</span>
                      {r.reviewer && <span className="text-sm text-muted">— {r.reviewer}</span>}
                    </div>
                    <div className="flex items-center gap-2 text-xs">
                      {r.orderNumber && (
                        <span dir="ltr" className="tabular text-muted">
                          {r.orderNumber}
                        </span>
                      )}
                      {r.ticket ? (
                        <Link href={`/crm/${r.ticket.id}`}>
                          <Badge tone="green">مرتبط بالتذكرة #{r.ticket.id}</Badge>
                        </Link>
                      ) : (
                        <Badge>غير مرتبط</Badge>
                      )}
                      <span className="text-stone-400">{date(r.createdAt)}</span>
                    </div>
                  </div>
                  {r.comment && <p className="mt-1 text-sm">{r.comment}</p>}
                  {(suggestions.get(r.id)?.length ?? 0) > 0 && (
                    <div className="mt-2 rounded-lg border border-sky-200 bg-sky-50 p-2">
                      <div className="mb-1 text-xs font-medium text-sky-800">اقتراحات ربط تلقائية:</div>
                      {suggestions.get(r.id)!.map((m) => (
                        <div key={m.ticketId} className="flex flex-wrap items-center justify-between gap-2 py-1 text-sm">
                          <span>
                            <Link className="link" href={`/crm/${m.ticketId}`}>
                              تذكرة #{m.ticketId}
                            </Link>{" "}
                            <span dir="ltr" className="text-xs">
                              ({m.order})
                            </span>
                            <span className="ms-2 text-xs text-stone-600">{m.reason}</span>
                          </span>
                          <ActionButton action={linkRating} fields={{ ratingId: r.id, ticketId: m.ticketId }} label="ربط" tone="neutral" />
                        </div>
                      ))}
                    </div>
                  )}
                </li>
              ))}
            </ul>
          ) : (
            <Empty>لا توجد تقييمات</Empty>
          )}
        </Card>
      </div>
    </>
  );
}
