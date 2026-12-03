"use server";
import { eq } from "drizzle-orm";
import { revalidatePath } from "next/cache";
import { z } from "zod";
import { db, schema as s } from "@/db";
import { requireUser } from "@/lib/auth";
import { action, fdObject } from "@/lib/actions";
import { AppError, assertRole } from "@/lib/rbac";

const ItemSchema = z.object({
  sku: z.string().trim().toUpperCase().regex(/^[A-Z]{2}-\d{3,}$/, "الرمز بالشكل AB-123"),
  name: z.string().trim().min(2, "اسم الصنف مطلوب"),
  category: z.string().trim().min(2, "التصنيف مطلوب"),
  unit: z.string().trim().min(1, "الوحدة مطلوبة"),
  price: z.coerce
    .number({ message: "أدخل سعراً صحيحاً" })
    .min(0, "السعر لا يكون سالباً")
    .max(10_000_000)
    .refine((v) => Math.abs(v * 100 - Math.round(v * 100)) < 1e-6, "السعر بخانتين عشريتين كحد أقصى"),
});

const deptIds = (fd: FormData) => [...new Set(fd.getAll("departments").map(Number).filter(Boolean))];

/** كتالوج واحد للشركة: مدير النظام فقط يضيف الأصناف ويحدد الأقسام التي تراها */
export const createItem = action(async (fd) => {
  const user = await requireUser();
  assertRole(user, "ADMIN");
  const d = ItemSchema.parse(fdObject(fd));
  const depts = deptIds(fd);
  if (!depts.length) throw new AppError("اختر قسماً واحداً على الأقل يرى الصنف");
  const dup = await db.query.items.findFirst({ where: eq(s.items.sku, d.sku) });
  if (dup) throw new AppError("الرمز مستخدم لصنف آخر");
  await db.transaction(async (tx) => {
    const [it] = await tx.insert(s.items).values(d).returning();
    await tx.insert(s.itemDepartments).values(depts.map((departmentId) => ({ itemId: it.id, departmentId })));
  });
  revalidatePath("/items");
  return "تمت إضافة الصنف";
});

export const updateItemAccess = action(async (fd) => {
  const user = await requireUser();
  assertRole(user, "ADMIN");
  const itemId = Number(fd.get("itemId"));
  const depts = deptIds(fd);
  await db.transaction(async (tx) => {
    await tx.delete(s.itemDepartments).where(eq(s.itemDepartments.itemId, itemId));
    if (depts.length) await tx.insert(s.itemDepartments).values(depts.map((departmentId) => ({ itemId, departmentId })));
  });
  revalidatePath("/items");
  return "تم تحديث صلاحيات الأقسام";
});
