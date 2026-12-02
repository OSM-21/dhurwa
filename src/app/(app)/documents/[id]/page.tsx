import { Printer } from "lucide-react";
import { eq } from "drizzle-orm";
import { notFound } from "next/navigation";
import { db, schema as s } from "@/db";
import { pageGuard } from "@/lib/guard";
import { hasRole } from "@/lib/rbac";
import { extractVariables } from "@/lib/templates";
import { Card, PageHeader } from "@/components/ui";
import { TemplateEditor } from "../template-editor";

export default async function TemplatePage({ params }: { params: Promise<{ id: string }> }) {
  const user = await pageGuard("documents");
  const id = Number((await params).id);
  const t = Number.isInteger(id) ? await db.query.documentTemplates.findFirst({ where: eq(s.documentTemplates.id, id) }) : undefined;
  if (!t) notFound();
  const vars = extractVariables(t.body);
  const todayStr = new Intl.DateTimeFormat("ar-SA-u-nu-latn-ca-gregory", { dateStyle: "long" }).format(new Date());

  return (
    <>
      <PageHeader back={{ href: "/documents", label: "المستندات" }} title={t.name} subtitle="عبّئ المتغيرات ثم اطبع PDF" />
      <div className="grid gap-6 xl:grid-cols-2">
        <Card variant="side" title="تعبئة المستند">
          {/* النموذج يرسل مباشرة لمسار PDF ويفتح في تبويب جديد */}
          <form action="/api/documents/pdf" method="post" target="_blank" className="space-y-3">
            <input type="hidden" name="templateId" value={t.id} />
            {vars.map((v) => (
              <label key={v} className="block">
                <span className="label">{v.replace(/_/g, " ")}</span>
                {/وصف|مخالفة|ملاحظ/.test(v) ? (
                  <textarea name={`var:${v}`} rows={3} className="input" />
                ) : (
                  <input name={`var:${v}`} defaultValue={v === "التاريخ" ? todayStr : ""} className="input" />
                )}
              </label>
            ))}
            <div className="flex gap-2 pt-2">
              <button name="mode" value="pdf" className="btn-primary"><Printer className="h-4 w-4" /> طباعة PDF</button>
              <button name="mode" value="preview" className="btn-ghost">معاينة</button>
            </div>
          </form>
        </Card>
        {hasRole(user, "HR", "ADMIN") && (
          <Card variant="side" title="تعديل القالب">
            <TemplateEditor initial={{ id: t.id, name: t.name, slug: t.slug, body: t.body }} />
          </Card>
        )}
      </div>
    </>
  );
}
