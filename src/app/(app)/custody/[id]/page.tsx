import { Printer } from "lucide-react";
import { and, asc, eq } from "drizzle-orm";
import { notFound } from "next/navigation";
import { db, schema as s } from "@/db";
import { pageGuard } from "@/lib/guard";
import { custodyScope, hasRole } from "@/lib/rbac";
import { CUSTODY_STATUS } from "@/lib/labels";
import { CUSTODY_TRANSITIONS, availableActions } from "@/lib/workflows";
import { dateTime, money } from "@/lib/format";
import { Card, Dl, PageHeader, StatusBadge, Stepper, Timeline } from "@/components/ui";
import { ActionButton, ActionForm, SubmitButton } from "@/components/forms";
import { transitionCustody, uploadCustodyAttachment } from "../actions";
import { FilePicker } from "@/components/file-picker";

export default async function CustodyDetail({ params }: { params: Promise<{ id: string }> }) {
  const user = await pageGuard("custody");
  const id = Number((await params).id);
  if (!Number.isInteger(id)) notFound();

  // النطاق يُطبّق هنا أيضاً: مدير قسم آخر يحصل على 404
  const c = await db.query.custodies.findFirst({
    where: and(eq(s.custodies.id, id), custodyScope(user)),
    with: {
      employee: true,
      department: true,
      requestedBy: true,
      events: { with: { actor: true }, orderBy: asc(s.custodyEvents.createdAt) },
    },
  });
  if (!c) notFound();

  const actions = availableActions(CUSTODY_TRANSITIONS, c.status, user.role);
  const canUpload = hasRole(user, "HR", "ADMIN") && ["HR_APPROVED", "DELIVERED"].includes(c.status);
  const canPrint = ["HR_APPROVED", "DELIVERED", "RETURNED", "CLOSED"].includes(c.status);

  return (
    <>
      <PageHeader
        back={{ href: "/custody", label: "العهد" }}
        title={`عهدة #${c.id} — ${c.type}`}
        subtitle={<StatusBadge map={CUSTODY_STATUS} value={c.status} />}
        actions={
          canPrint && (
            <a href={`/api/documents/pdf?template=custody-receipt&custodyId=${c.id}`} target="_blank" className="btn-ghost">
              <Printer className="h-4 w-4" /> نموذج الاستلام PDF
            </a>
          )
        }
      />
      <div className="card mb-6 px-5 py-4">
        <Stepper
          steps={["جديد", "معتمد من HR", "مُسلّم (مُفعّل)", "مُرجَع", "مغلق"]}
          current={c.status === "REJECTED" ? 0 : ["NEW", "HR_APPROVED", "DELIVERED", "RETURNED", "CLOSED"].indexOf(c.status) + 1}
          complete={c.status === "CLOSED"}
          rejected={c.status === "REJECTED"}
          rejectedLabel="مرفوض من الموارد البشرية"
        />
      </div>
      <div className="grid gap-6 lg:grid-cols-[1fr_380px]">
        <div className="space-y-6">
          <Card title="بيانات العهدة">
            <Dl
              rows={[
                ["الموظف", `${c.employee.name} — ${c.employee.jobTitle}`],
                ["القسم", c.department.name],
                ["نوع العهدة", c.type],
                ["القيمة", <span key="v" className="tabular">{money(c.value)}</span>],
                ["الوصف", c.description],
                ["طلبها", `${c.requestedBy.name} — ${dateTime(c.createdAt)}`],
                ...(c.rejectReason ? ([["سبب الرفض", <span key="r" className="text-red-700">{c.rejectReason}</span>]] as [string, React.ReactNode][]) : []),
              ]}
            />
          </Card>

          {actions.length > 0 && (
            <Card title="الإجراءات المتاحة لك" description="كل إجراء يُسجَّل في سجل الحركات ويصل إشعاره لمقدم الطلب" className="ring-2 ring-dawn-100 border-dawn-400/60">
              <div className="flex flex-wrap gap-2">
                {actions.map((a) => {
                  const t = CUSTODY_TRANSITIONS[a];
                  return (
                    <ActionButton
                      key={a}
                      action={transitionCustody}
                      fields={{ id: c.id, act: a }}
                      label={t.label}
                      tone={t.tone}
                      requiresNote={t.requiresNote}
                      notePlaceholder="سبب الرفض"
                    />
                  );
                })}
              </div>
            </Card>
          )}

          <Card title="صورة الاستلام">
            {c.attachmentPath ? (
              c.attachmentPath.endsWith(".pdf") ? (
                <a className="link" href={`/api/files/custody/${c.id}`} target="_blank">فتح ملف الاستلام (PDF)</a>
              ) : (
                // eslint-disable-next-line @next/next/no-img-element
                <img src={`/api/files/custody/${c.id}`} alt="صورة الاستلام" className="max-h-80 rounded-lg border border-line" />
              )
            ) : (
              <p className="text-sm text-muted">لا يوجد مرفق بعد.</p>
            )}
            {canUpload && (
              <ActionForm action={uploadCustodyAttachment} className="mt-4 flex flex-wrap items-center gap-2">
                <input type="hidden" name="id" value={c.id} />
                <FilePicker name="file" accept="image/*,application/pdf" />
                <SubmitButton className="btn-ghost">رفع</SubmitButton>
              </ActionForm>
            )}
          </Card>
        </div>

        <Card title="سجل الحركات" className="h-fit">
          <Timeline
            items={c.events.map((e) => ({
              key: e.id,
              title:
                e.fromStatus === e.toStatus ? (
                  "تحديث"
                ) : (
                  <>
                    {e.fromStatus ? `${CUSTODY_STATUS[e.fromStatus][0]} ← ` : ""}
                    {CUSTODY_STATUS[e.toStatus][0]}
                  </>
                ),
              meta: `${e.actor.name} — ${dateTime(e.createdAt)}`,
              note: e.note,
            }))}
          />
        </Card>
      </div>
    </>
  );
}
