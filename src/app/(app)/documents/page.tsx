import Link from "next/link";
import { asc } from "drizzle-orm";
import { db, schema as s } from "@/db";
import { pageGuard } from "@/lib/guard";
import { hasRole } from "@/lib/rbac";
import { extractVariables } from "@/lib/templates";
import { date } from "@/lib/format";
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
      <div className="grid gap-6 xl:grid-cols-[1fr_460px]">
        <div className="grid gap-4 sm:grid-cols-2">
          {templates.length ? templates.map((t) => {
            const vars = extractVariables(t.body);
            return (
              <Link key={t.id} href={`/documents/${t.id}`} className="card block p-4 transition hover:border-brand-500">
                <div className="mb-1 text-3xl" aria-hidden>📄</div>
                <div className="font-semibold">{t.name}</div>
                <div className="mb-3 text-xs text-stone-500" dir="ltr">{t.slug} · {date(t.updatedAt)}</div>
                <div className="flex flex-wrap gap-1">
                  {vars.slice(0, 6).map((v) => <Badge key={v} tone="teal">{v.replace(/_/g, " ")}</Badge>)}
                  {vars.length > 6 && <Badge>+{vars.length - 6}</Badge>}
                </div>
              </Link>
            );
          }) : <Empty>لا توجد قوالب</Empty>}
        </div>
        {canEdit && (
          <Card title="قالب جديد" className="h-fit">
            <TemplateEditor />
          </Card>
        )}
      </div>
    </>
  );
}
