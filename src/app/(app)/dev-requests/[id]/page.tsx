import { and, asc, eq } from "drizzle-orm";
import { notFound } from "next/navigation";
import { db, schema as s } from "@/db";
import { pageGuard } from "@/lib/guard";
import { devScope } from "@/lib/rbac";
import { DEV_STATUS } from "@/lib/labels";
import { DEV_TRANSITIONS, availableActions } from "@/lib/workflows";
import { dateTime } from "@/lib/format";
import { Badge, Card, PageHeader, StatusBadge, Timeline } from "@/components/ui";
import { ActionButton } from "@/components/forms";
import { transitionDevRequest } from "../actions";
import { PlanChat } from "./plan-chat";

const STAGES = ["DRAFT", "PENDING_MANAGER", "PENDING_TECH", "READY"] as const;
const STAGE_LABEL = ["مسودة", "مدير القسم", "مدير التقنية", "جاهز للتطوير"];

export default async function DevRequestDetail({ params }: { params: Promise<{ id: string }> }) {
  const user = await pageGuard("dev");
  const id = Number((await params).id);
  if (!Number.isInteger(id)) notFound();
  const r = await db.query.devRequests.findFirst({
    where: and(eq(s.devRequests.id, id), devScope(user)),
    with: {
      department: true,
      createdBy: true,
      messages: { orderBy: asc(s.devRequestMessages.createdAt) },
      events: { with: { actor: true }, orderBy: asc(s.devRequestEvents.createdAt) },
    },
  });
  if (!r) notFound();

  // الأزرار المتاحة حسب الدور والحالة، مع نفس قواعد الخادم الإضافية
  const actions = availableActions(DEV_TRANSITIONS, r.status, user.role).filter((a) => {
    if (a === "submit") return r.createdById === user.id;
    if (a === "managerApprove" || a === "backToDraft") return user.departmentId === r.departmentId;
    if (a === "reject") return r.status === "PENDING_MANAGER" ? user.role === "DEPT_MANAGER" && user.departmentId === r.departmentId : user.role === "ADMIN";
    return true;
  });
  const idx = STAGES.indexOf(r.status as (typeof STAGES)[number]);
  const canChat = r.status === "DRAFT" && r.createdById === user.id;
  const plan = r.plan;

  return (
    <>
      <PageHeader
        back={{ href: "/dev-requests", label: "طلبات التطوير" }}
        title={`#${r.id} — ${r.title}`}
        subtitle={<span className="flex flex-wrap items-center gap-2"><StatusBadge map={DEV_STATUS} value={r.status} /> {r.department.name} — {r.createdBy.name}</span>}
      />
      <ol className="mb-6 flex flex-wrap items-center gap-1 text-sm">
        {STAGE_LABEL.map((l, i) => (
          <li key={l} className="flex items-center gap-1">
            <span className={`rounded-full px-3 py-1 ${r.status === "REJECTED" ? "bg-stone-100 text-stone-400" : i < idx || r.status === "READY" ? "bg-emerald-100 text-emerald-800" : i === idx ? "bg-amber-100 text-amber-800 ring-1 ring-amber-300" : "bg-stone-100 text-stone-500"}`}>{l}</span>
            {i < STAGE_LABEL.length - 1 && <span className="text-stone-300">←</span>}
          </li>
        ))}
        {r.status === "REJECTED" && <Badge tone="red">مرفوض: {r.rejectReason}</Badge>}
      </ol>

      <div className="grid gap-6 lg:grid-cols-[1fr_420px]">
        <div className="space-y-6">
          <Card title="الخطة" actions={<Badge tone={r.aiSource === "claude" ? "green" : "gray"}>{r.aiSource === "claude" ? "مولّدة بـ Claude" : "مولّدة بالمحاكاة"}</Badge>}>
            {plan ? (
              <div className="space-y-5">
                <div>
                  <h3 className="mb-1 text-sm font-semibold text-brand-700">الهدف</h3>
                  <p className="text-sm leading-7">{plan.goal}</p>
                </div>
                <div>
                  <h3 className="mb-2 text-sm font-semibold text-brand-700">الخطوات</h3>
                  <ol className="space-y-2">
                    {plan.steps.map((st, i) => (
                      <li key={i} className="flex gap-3 text-sm">
                        <span className="tabular grid h-6 w-6 shrink-0 place-items-center rounded-full bg-brand-50 text-xs font-bold text-brand-700">{i + 1}</span>
                        <span className="pt-0.5">{st}</span>
                      </li>
                    ))}
                  </ol>
                </div>
                <div>
                  <h3 className="mb-2 text-sm font-semibold text-brand-700">الشاشات المتأثرة</h3>
                  <div className="flex flex-wrap gap-2">{plan.screens.map((sc) => <Badge key={sc} tone="violet">{sc}</Badge>)}</div>
                </div>
              </div>
            ) : <p className="text-sm text-stone-500">لا توجد خطة.</p>}
          </Card>

          <Card title="الفكرة الأصلية"><p className="whitespace-pre-line text-sm">{r.idea}</p></Card>

          {actions.length > 0 && (
            <Card title="الإجراءات المتاحة لك">
              <div className="flex flex-wrap gap-2">
                {actions.map((a) => {
                  const t = DEV_TRANSITIONS[a];
                  return <ActionButton key={a} action={transitionDevRequest} fields={{ id: r.id, act: a }} label={t.label} tone={t.tone} requiresNote={t.requiresNote} notePlaceholder="سبب الرفض" />;
                })}
              </div>
            </Card>
          )}
        </div>

        <div className="space-y-6">
          <Card title="المحادثة مع الذكاء الاصطناعي">
            <PlanChat id={r.id} messages={r.messages.map((m) => ({ id: m.id, role: m.role, content: m.content }))} enabled={canChat} />
          </Card>
          <Card title="سجل الاعتمادات">
            <Timeline
              items={[
                { key: "c", title: "إنشاء الطلب", meta: `${r.createdBy.name} — ${dateTime(r.createdAt)}` },
                ...r.events.map((e) => ({ key: e.id, title: `${DEV_STATUS[e.fromStatus][0]} ← ${DEV_STATUS[e.toStatus][0]}`, meta: `${e.actor.name} — ${dateTime(e.createdAt)}`, note: e.note })),
              ]}
            />
          </Card>
        </div>
      </div>
    </>
  );
}
