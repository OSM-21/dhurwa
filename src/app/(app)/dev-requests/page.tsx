import { Sparkles } from "lucide-react";
import Link from "next/link";
import { desc } from "drizzle-orm";
import { db, schema as s } from "@/db";
import { pageGuard } from "@/lib/guard";
import { devScope, hasRole } from "@/lib/rbac";
import { aiEnabled } from "@/lib/ai";
import { DEV_STATUS } from "@/lib/labels";
import { date } from "@/lib/format";
import { Badge, Card, Empty, Field, PageHeader, StatusBadge } from "@/components/ui";
import { ActionForm, SubmitButton } from "@/components/forms";
import { createDevRequest } from "./actions";

export const metadata = { title: "طلبات التطوير" };

export default async function DevRequestsPage() {
  const user = await pageGuard("dev");
  const rows = await db.query.devRequests.findMany({ where: devScope(user), with: { department: true, createdBy: true }, orderBy: desc(s.devRequests.updatedAt) });
  const ai = aiEnabled();
  return (
    <>
      <PageHeader
        title="طلبات التطوير بالذكاء الاصطناعي"
        subtitle="اكتب فكرة أو مشكلة ← تتحول لخطة منظمة ← اعتماد مدير القسم ← اعتماد مدير التقنية ← جاهز للتطوير"
        actions={<Badge tone={ai ? "green" : "amber"}>{ai ? "متصل بـ Claude API" : "وضع المحاكاة (لا يوجد مفتاح API)"}</Badge>}
      />
      {/* العمود الجانبي يُحجز فقط إذا كان للمستخدم نموذج فيه */}
      <div className={`grid gap-6 ${hasRole(user, "DEPT_MANAGER", "ADMIN") ? "xl:grid-cols-[minmax(0,1fr)_400px]" : ""}`}>
        <Card>
          {rows.length ? (
            <ul className="divide-y divide-line">
              {rows.map((r) => (
                <li key={r.id} className="flex flex-wrap items-center justify-between gap-2 py-3">
                  <div>
                    <Link href={`/dev-requests/${r.id}`} className="font-medium hover:text-brand-700">#{r.id} — {r.title}</Link>
                    <div className="text-xs text-muted">{r.department.name} — {r.createdBy.name} — آخر تحديث {date(r.updatedAt)}</div>
                  </div>
                  <StatusBadge map={DEV_STATUS} value={r.status} />
                </li>
              ))}
            </ul>
          ) : <Empty>لا توجد طلبات</Empty>}
        </Card>
        {hasRole(user, "DEPT_MANAGER", "ADMIN") && (
          <Card variant="side" title="فكرة جديدة" className="h-fit">
            <ActionForm action={createDevRequest}>
              <Field label="العنوان"><input name="title" required className="input" placeholder="مثال: تنبيه قبل انتهاء العهد المؤقتة" /></Field>
              <Field label="الفكرة أو المشكلة" hint="اكتب بلغتك العادية: ما المشكلة؟ من يتأثر؟ ما النتيجة المطلوبة؟">
                <textarea name="idea" required rows={6} className="input" />
              </Field>
              <SubmitButton pendingText="الذكاء الاصطناعي يكتب الخطة..."><Sparkles className="h-4 w-4" /> حوّلها لخطة</SubmitButton>
            </ActionForm>
          </Card>
        )}
      </div>
    </>
  );
}
