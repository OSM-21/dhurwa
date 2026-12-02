// توليد مستند PDF من قالب.
// GET  ?template=custody-receipt&custodyId=5  → يعبّي القالب تلقائياً من بيانات العهدة (إضافي)
// POST templateId + قيم المتغيرات من النموذج
import { and, eq } from "drizzle-orm";
import { db, schema as s } from "@/db";
import { getCurrentUser, type SessionUser } from "@/lib/auth";
import { canAccess, custodyScope } from "@/lib/rbac";
import { extractVariables, fillTemplate } from "@/lib/templates";
import { documentHtml, renderPdf } from "@/lib/pdf";

export const runtime = "nodejs";

async function respond(title: string, body: string, filename: string, preview: boolean) {
  if (!preview) {
    const pdf = await renderPdf(documentHtml(title, body));
    if (pdf)
      return new Response(new Uint8Array(pdf), {
        headers: { "content-type": "application/pdf", "content-disposition": `inline; filename*=UTF-8''${encodeURIComponent(filename)}.pdf` },
      });
  }
  // معاينة أو عدم توفر Chrome: صفحة HTML بنفس التنسيق تفتح نافذة الطباعة (حفظ كـ PDF)
  return new Response(documentHtml(title, body, { autoPrint: !preview }), { headers: { "content-type": "text/html; charset=utf-8" } });
}

const today = () => new Intl.DateTimeFormat("ar-SA-u-nu-latn-ca-gregory", { dateStyle: "long" }).format(new Date());

async function custodyValues(user: SessionUser, custodyId: number) {
  const c = await db.query.custodies.findFirst({
    where: and(eq(s.custodies.id, custodyId), custodyScope(user)),
    with: { employee: true, department: true },
  });
  if (!c) return null;
  return {
    رقم_العهدة: `CUS-${String(c.id).padStart(5, "0")}`,
    التاريخ: today(),
    اسم_الموظف: c.employee.name,
    المسمى_الوظيفي: c.employee.jobTitle,
    القسم: c.department.name,
    نوع_العهدة: c.type,
    الوصف: c.description,
    القيمة: c.value.toLocaleString("en", { minimumFractionDigits: 2 }),
  };
}

export async function GET(req: Request) {
  const user = await getCurrentUser();
  if (!user) return new Response("غير مصرح", { status: 401 });
  const url = new URL(req.url);
  const slug = url.searchParams.get("template");
  const custodyId = Number(url.searchParams.get("custodyId"));
  if (slug !== "custody-receipt" || !custodyId) return new Response("طلب غير صحيح", { status: 400 });
  if (!canAccess(user, "custody")) return new Response("غير مصرح", { status: 403 });

  const tpl = await db.query.documentTemplates.findFirst({ where: eq(s.documentTemplates.slug, slug) });
  if (!tpl) return new Response("القالب غير موجود", { status: 404 });
  const values = await custodyValues(user, custodyId);
  if (!values) return new Response("العهدة غير موجودة", { status: 404 });
  return respond(tpl.name, fillTemplate(tpl.body, values), `${tpl.name}-${values.رقم_العهدة}`, url.searchParams.has("preview"));
}

export async function POST(req: Request) {
  const user = await getCurrentUser();
  if (!user || !canAccess(user, "documents")) return new Response("غير مصرح", { status: 403 });
  const fd = await req.formData();
  const tpl = await db.query.documentTemplates.findFirst({ where: eq(s.documentTemplates.id, Number(fd.get("templateId"))) });
  if (!tpl) return new Response("القالب غير موجود", { status: 404 });
  const values: Record<string, string> = {};
  for (const v of extractVariables(tpl.body)) values[v] = String(fd.get(`var:${v}`) ?? "").slice(0, 2000);
  return respond(tpl.name, fillTemplate(tpl.body, values), tpl.name, fd.get("mode") === "preview");
}
