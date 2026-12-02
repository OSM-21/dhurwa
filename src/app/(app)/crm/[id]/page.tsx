import Link from "next/link";
import { and, asc, eq } from "drizzle-orm";
import { notFound } from "next/navigation";
import { db, schema as s } from "@/db";
import { pageGuard } from "@/lib/guard";
import { hasRole, ticketScope } from "@/lib/rbac";
import { COMPENSATION_TYPE, OPS_STATUS, RATING_SOURCE, TICKET_STATUS, TICKET_TYPE } from "@/lib/labels";
import { dateTime, money } from "@/lib/format";
import { Card, Dl, Empty, Field, PageHeader, StatusBadge } from "@/components/ui";
import { ActionButton, ActionForm, SubmitButton } from "@/components/forms";
import { addCompensation, closeOpsAction, raiseOpsAction, respondOpsAction, setTicketStatus } from "../actions";

export default async function TicketDetail({ params }: { params: Promise<{ id: string }> }) {
  const user = await pageGuard("crm");
  const id = Number((await params).id);
  if (!Number.isInteger(id)) notFound();
  const t = await db.query.tickets.findFirst({
    where: and(eq(s.tickets.id, id), ticketScope(user)),
    with: {
      customer: true,
      branch: true,
      createdBy: true,
      compensations: { orderBy: asc(s.compensations.createdAt) },
      ratings: true,
      opsAction: { with: { raisedBy: true, respondedBy: true } },
    },
  });
  if (!t) notFound();

  const isOps = hasRole(user, "OPERATIONS", "ADMIN");
  const total = t.compensations.reduce((a, c) => a + c.value, 0);
  const a = t.opsAction;
  const canRaise = isOps && t.status === "CLOSED" && t.compensations.length > 0 && !a;

  return (
    <>
      <PageHeader
        back={{ href: "/crm", label: "التذاكر" }}
        title={`تذكرة #${t.id} — ${TICKET_TYPE[t.type]}`}
        subtitle={<StatusBadge map={TICKET_STATUS} value={t.status} />}
        actions={
          isOps && (
            <>
              {t.status === "OPEN" && <ActionButton action={setTicketStatus} fields={{ id: t.id, status: "IN_PROGRESS" }} label="بدء المعالجة" tone="neutral" />}
              {t.status !== "CLOSED" && <ActionButton action={setTicketStatus} fields={{ id: t.id, status: "CLOSED" }} label="إغلاق التذكرة" />}
              {t.status === "CLOSED" && !a && <ActionButton action={setTicketStatus} fields={{ id: t.id, status: "IN_PROGRESS" }} label="إعادة فتح" tone="neutral" />}
            </>
          )
        }
      />
      <div className="grid gap-6 lg:grid-cols-2">
        <Card title="بيانات الشكوى">
          <Dl
            rows={[
              ["العميل", `${t.customer.name}`],
              ["الجوال", <span key="p" dir="ltr" className="tabular">{t.customer.phone}</span>],
              ["الفرع", `${t.branch.name} — ${t.branch.city}`],
              ["رقم الطلب", <span key="o" dir="ltr" className="tabular">{t.orderNumber}</span>],
              ["التفاصيل", t.description],
              ["سجّلها", `${t.createdBy.name} — ${dateTime(t.createdAt)}`],
              ["أُغلقت", dateTime(t.closedAt)],
            ]}
          />
        </Card>

        <Card title={`تقييم العميل (مرتبط برقم الطلب ${t.orderNumber})`}>
          {t.ratings.length ? (
            <ul className="space-y-3">
              {t.ratings.map((r) => (
                <li key={r.id} className="rounded-lg bg-stone-50 p-3">
                  <div className="flex items-center justify-between">
                    <span className="text-lg text-amber-500">{"★".repeat(r.score)}<span className="text-stone-300">{"★".repeat(5 - r.score)}</span></span>
                    <span className="text-xs text-stone-500">{RATING_SOURCE[r.source]} {r.reviewer ? `— ${r.reviewer}` : ""}</span>
                  </div>
                  {r.comment && <p className="mt-1 text-sm">{r.comment}</p>}
                </li>
              ))}
            </ul>
          ) : <Empty>لا يوجد تقييم مرتبط بهذا الطلب</Empty>}
        </Card>

        <Card title="التعويضات" actions={<span className="tabular text-sm font-semibold">الإجمالي: {money(total)}</span>}>
          {t.compensations.length ? (
            <table className="tbl mb-4">
              <thead><tr><th>النوع</th><th>القيمة</th><th>التاريخ</th></tr></thead>
              <tbody>
                {t.compensations.map((c) => (
                  <tr key={c.id}><td>{COMPENSATION_TYPE[c.type]}</td><td className="tabular">{money(c.value)}</td><td className="text-xs text-stone-500">{dateTime(c.createdAt)}</td></tr>
                ))}
              </tbody>
            </table>
          ) : <p className="mb-4 text-sm text-stone-500">لا توجد تعويضات.</p>}
          {isOps && t.status !== "CLOSED" && (
            <ActionForm action={addCompensation} className="grid gap-2 sm:grid-cols-[1fr_1fr_auto]">
              <input type="hidden" name="ticketId" value={t.id} />
              <select name="type" required className="input" defaultValue="">
                <option value="" disabled>نوع التعويض</option>
                {Object.entries(COMPENSATION_TYPE).map(([k, l]) => <option key={k} value={k}>{l}</option>)}
              </select>
              <input name="value" type="number" step="0.01" min="0.01" required placeholder="القيمة (ر.س)" className="input" />
              <SubmitButton>إضافة</SubmitButton>
            </ActionForm>
          )}
        </Card>

        <Card title="الإجراء التشغيلي" actions={a && <StatusBadge map={OPS_STATUS} value={a.status} />}>
          {a ? (
            <div className="space-y-4">
              <ol className="flex flex-wrap items-center gap-1 text-xs">
                {["العمليات", "الفرع", "العمليات (إغلاق)"].map((l, i) => {
                  const idx = { SENT_TO_BRANCH: 1, BRANCH_RESPONDED: 2, CLOSED: 3 }[a.status];
                  return (
                    <li key={l} className="flex items-center gap-1">
                      <span className={`rounded-full px-2 py-0.5 ${i < idx ? "bg-emerald-100 text-emerald-800" : i === idx ? "bg-amber-100 text-amber-800 ring-1 ring-amber-300" : "bg-stone-100 text-stone-500"}`}>{l}</span>
                      {i < 2 && <span className="text-stone-300">←</span>}
                    </li>
                  );
                })}
              </ol>
              <div>
                <div className="text-xs text-stone-500">المطلوب من الفرع — {a.raisedBy.name} ({dateTime(a.createdAt)})</div>
                <p className="whitespace-pre-line text-sm">{a.request}</p>
              </div>
              {a.rootCause && (
                <div className="rounded-lg bg-stone-50 p-3 text-sm">
                  <div className="text-xs text-stone-500">رد الفرع — {a.respondedBy?.name} ({dateTime(a.respondedAt)})</div>
                  <p><b>السبب:</b> {a.rootCause}</p>
                  <p><b>الإجراء المتخذ:</b> {a.actionTaken}</p>
                </div>
              )}
              {a.status === "SENT_TO_BRANCH" && hasRole(user, "BRANCH_MANAGER", "ADMIN") && (
                <ActionForm action={respondOpsAction}>
                  <input type="hidden" name="id" value={a.id} />
                  <Field label="السبب"><textarea name="rootCause" required rows={2} className="input" /></Field>
                  <Field label="الإجراء المتخذ"><textarea name="actionTaken" required rows={2} className="input" /></Field>
                  <SubmitButton>إرسال الرد للعمليات</SubmitButton>
                </ActionForm>
              )}
              {a.status === "BRANCH_RESPONDED" && isOps && (
                <div className="flex flex-wrap gap-2">
                  <ActionButton action={closeOpsAction} fields={{ id: a.id, decision: "close" }} label="إغلاق الإجراء" />
                  <ActionButton action={closeOpsAction} fields={{ id: a.id, decision: "return" }} label="إعادة للفرع" tone="neutral" requiresNote notePlaceholder="ما الناقص في الرد؟" />
                </div>
              )}
            </div>
          ) : canRaise ? (
            <ActionForm action={raiseOpsAction}>
              <input type="hidden" name="ticketId" value={t.id} />
              <Field label={`المطلوب من ${t.branch.name}`}><textarea name="request" required rows={3} className="input" placeholder="مثال: توضيح سبب التأخير وخطة منع تكراره" /></Field>
              <SubmitButton>رفع إجراء تشغيلي للفرع</SubmitButton>
            </ActionForm>
          ) : (
            <p className="text-sm text-stone-500">يُرفع الإجراء التشغيلي بعد إغلاق تذكرة فيها تعويض.</p>
          )}
        </Card>
      </div>
      <p className="mt-6 text-center text-xs text-stone-400"><Link href="/crm/actions" className="hover:underline">كل الإجراءات التشغيلية</Link></p>
    </>
  );
}
