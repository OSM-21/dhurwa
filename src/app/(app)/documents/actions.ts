"use server";
import { and, eq, ne } from "drizzle-orm";
import { revalidatePath } from "next/cache";
import { redirect } from "next/navigation";
import { z } from "zod";
import { db, schema as s } from "@/db";
import { requireUser } from "@/lib/auth";
import { action, fdObject } from "@/lib/actions";
import { AppError, assertRole } from "@/lib/rbac";
import { extractVariables } from "@/lib/templates";

const TemplateSchema = z.object({
  name: z.string().trim().min(3, "اسم القالب مطلوب").max(160),
  slug: z.string().trim().toLowerCase().regex(/^[a-z0-9-]{3,80}$/, "المعرّف بحروف إنجليزية صغيرة وشرطات فقط"),
  body: z.string().trim().min(10, "نص القالب قصير"),
});

/** الموارد البشرية ومدير النظام يديرون القوالب */
export const saveTemplate = action(async (fd) => {
  const user = await requireUser();
  assertRole(user, "HR", "ADMIN");
  const id = Number(fd.get("id")) || null;
  const d = TemplateSchema.parse(fdObject(fd));
  if (!extractVariables(d.body).length) throw new AppError("أضف متغيراً واحداً على الأقل بالشكل {{اسم_المتغير}}");
  const dup = await db.query.documentTemplates.findFirst({
    where: id ? and(eq(s.documentTemplates.slug, d.slug), ne(s.documentTemplates.id, id)) : eq(s.documentTemplates.slug, d.slug),
  });
  if (dup) throw new AppError("المعرّف مستخدم لقالب آخر");
  let newId = id;
  if (id) await db.update(s.documentTemplates).set({ ...d, updatedAt: new Date() }).where(eq(s.documentTemplates.id, id));
  else newId = (await db.insert(s.documentTemplates).values(d).returning())[0].id;
  revalidatePath("/documents", "layout");
  if (!id) redirect(`/documents/${newId}`);
  return "تم حفظ القالب";
});
