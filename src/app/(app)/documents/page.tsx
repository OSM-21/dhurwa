import Link from "next/link";
import { asc } from "drizzle-orm";
import { db, schema as s } from "@/db";
import { pageGuard } from "@/lib/guard";
import { hasRole } from "@/lib/rbac";
import { extractVariables } from "@/lib/templates";
import { date } from "@/lib/format";
import { FileText } from "lucide-react";
import { Badge, Card, Empty, PageHeader } from "@/components/ui";
import { TemplateEditor } from "./template-editor";

export const metadata = { title: "مستندات «أوراق»" };

export default async function DocumentsPage() {
  const user = await pageGuard("documents");
  const templates = await db.query.documentTemplates.findMany({ orderBy: asc(s.documentTemplates.id) });
  const canEdit = hasRole(user, "HR", "ADMIN");
  return (
    <>
      <PageHeader title="مستندات «أوراق»" subtitle="قوالب بمتغيرات تُعبّأ وتُطبع PDF بالعربي (RTL، خط عربي، حدود A4)" />
      {/* العمود الجانبي يُحجز فقط إذا كان للمستخدم نموذج فيه */}
      <div className={`grid gap-6 ${canEdit ? "xl:grid-cols-[minmax(0,1fr)_460px]" : ""}`}>
        <div className="grid gap-4 sm:grid-cols-2">
          {templates.length ? templates.map((t) => {
            const vars = extractVariables(t.body);
            return (
              <Link key={t.id} href={`/documents/${t.id}`} className="card block p-5 transition hover:border-brand-500 hover:shadow-[0_2px_0_var(--color-brand-100)]">
                <span className="mb-3 grid h-10 w-10 place-items-center rounded-lg bg-brand-50 text-brand-700"><FileText className="h-5 w-5" /></span>
                <div className="font-semibold">{t.name}</div>
                <div className="mb-3 mt-0.5 text-xs text-muted">آخر تعديل <span className="tabular">{date(t.updatedAt)}</span> · {vars.length} حقول</div>
                <div className="flex flex-wrap gap-1">
                  {vars.slice(0, 6).map((v) => <Badge key={v} tone="gray" dot={false}>{v.replace(/_/g, " ")}</Badge>)}
                  {vars.length > 6 && <Badge dot={false}>+{vars.length - 6}</Badge>}
                </div>
              </Link>
            );
          }) : <Empty>لا توجد قوالب</Empty>}
        </div>
        {canEdit && (
          <Card variant="side" title="قالب جديد" className="h-fit">
            <TemplateEditor />
          </Card>
        )}
      </div>
    </>
  );
}
