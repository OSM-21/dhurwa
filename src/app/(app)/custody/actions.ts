"use server";
import { and, eq } from "drizzle-orm";
import { revalidatePath } from "next/cache";
import { mkdir, writeFile } from "node:fs/promises";
import path from "node:path";
import { z } from "zod";
import { moneyAmount } from "@/lib/validation";
import { db, schema as s } from "@/db";
import { requireUser } from "@/lib/auth";
import { action, fdObject } from "@/lib/actions";
import { AppError, assertModule, assertRole, custodyScope, ForbiddenError } from "@/lib/rbac";
import { CUSTODY_TRANSITIONS, checkTransition, type CustodyAction } from "@/lib/workflows";
import { CUSTODY_STATUS } from "@/lib/labels";
import { notifyRoles, notifyUsers } from "@/lib/notify";
import { UPLOAD_ROOT } from "@/lib/uploads";

const CreateSchema = z.object({
  employeeId: z.coerce.number().int().positive("اختر الموظف"),
  type: z.string().trim().min(2, "نوع العهدة مطلوب").max(80),
  description: z.string().trim().min(3, "الوصف مطلوب"),
  value: moneyAmount(10_000_000),
});

/** مدير القسم ينشئ طلب عهدة لموظف في قسمه */
export const createCustody = action(async (fd) => {
  const user = await requireUser();
  assertRole(user, "DEPT_MANAGER", "ADMIN");
  const data = CreateSchema.parse(fdObject(fd));

  const emp = await db.query.employees.findFirst({ where: eq(s.employees.id, data.employeeId) });
  if (!emp) throw new AppError("الموظف غير موجود");
  // مدير القسم لا يطلب عهدة إلا لموظفي قسمه — يُفحص هنا في الخادم
  if (user.role === "DEPT_MANAGER" && emp.departmentId !== user.departmentId) throw new ForbiddenError("لا يمكنك طلب عهدة لموظف خارج قسمك");

  await db.transaction(async (tx) => {
    const [c] = await tx
      .insert(s.custodies)
      .values({ ...data, departmentId: emp.departmentId, requestedById: user.id })
      .returning();
    await tx.insert(s.custodyEvents).values({ custodyId: c.id, fromStatus: null, toStatus: "NEW", actorId: user.id, note: "إنشاء الطلب" });
    await notifyRoles(tx, ["HR"], `طلب عهدة جديد: ${c.type} — ${emp.name}`, `/custody/${c.id}`);
  });
  revalidatePath("/custody");
  return "تم إنشاء طلب العهدة وإرساله للموارد البشرية";
});

/** تغيير حالة العهدة عبر آلة الحالات + سجل حركة + إشعار */
export const transitionCustody = action(async (fd) => {
  const user = await requireUser();
  assertModule(user, "custody");
  const id = Number(fd.get("id"));
  const act = String(fd.get("act")) as CustodyAction;
  const note = String(fd.get("note") ?? "").trim() || null;
  const t = CUSTODY_TRANSITIONS[act];
  if (!t) throw new AppError("إجراء غير معروف");
  if (t.requiresNote && !note) throw new AppError("السبب مطلوب");

  const result = await db.transaction(async (tx) => {
    // قفل السجل لمنع تنفيذ إجراءين متزامنين على نفس العهدة
    const [c] = await tx.select().from(s.custodies).where(and(eq(s.custodies.id, id), custodyScope(user))).for("update");
    if (!c) throw new AppError("العهدة غير موجودة");
    const err = checkTransition(t, c.status, user.role);
    if (err) throw new AppError(err);

    await tx
      .update(s.custodies)
      .set({ status: t.to, rejectReason: t.to === "REJECTED" ? note : c.rejectReason, updatedAt: new Date() })
      .where(eq(s.custodies.id, id));
    await tx.insert(s.custodyEvents).values({ custodyId: id, fromStatus: c.status, toStatus: t.to, actorId: user.id, note });
    // إشعار مقدم الطلب بكل تغيير
    await notifyUsers(tx, [c.requestedById].filter((u) => u !== user.id), `العهدة #${id} (${c.type}) أصبحت: ${CUSTODY_STATUS[t.to][0]}`, `/custody/${id}`);
    return t.to;
  });
  revalidatePath("/custody");
  revalidatePath(`/custody/${id}`);
  return `تم تغيير الحالة إلى: ${CUSTODY_STATUS[result][0]}`;
});

const ALLOWED = { "image/jpeg": "jpg", "image/png": "png", "image/webp": "webp", "application/pdf": "pdf" } as const;

/** رفع صورة/ملف الاستلام (إضافي) — يُخزّن خارج public ويُقدَّم عبر مسار يتحقق من الصلاحية */
export const uploadCustodyAttachment = action(async (fd) => {
  const user = await requireUser();
  assertRole(user, "HR", "ADMIN");
  const id = Number(fd.get("id"));
  const file = fd.get("file");
  if (!(file instanceof File) || file.size === 0) throw new AppError("اختر ملفاً");
  if (file.size > 5 * 1024 * 1024) throw new AppError("الحد الأقصى 5 ميجابايت");
  const ext = ALLOWED[file.type as keyof typeof ALLOWED];
  if (!ext) throw new AppError("الصيغ المسموحة: JPG, PNG, WEBP, PDF");

  const c = await db.query.custodies.findFirst({ where: eq(s.custodies.id, id) });
  if (!c) throw new AppError("العهدة غير موجودة");

  const dir = path.join(UPLOAD_ROOT, "custody");
  await mkdir(dir, { recursive: true });
  const name = `${id}-${Date.now()}.${ext}`;
  await writeFile(path.join(dir, name), Buffer.from(await file.arrayBuffer()));
  await db.transaction(async (tx) => {
    await tx.update(s.custodies).set({ attachmentPath: name, updatedAt: new Date() }).where(eq(s.custodies.id, id));
    await tx.insert(s.custodyEvents).values({ custodyId: id, fromStatus: c.status, toStatus: c.status, actorId: user.id, note: "إرفاق صورة الاستلام" });
  });
  revalidatePath(`/custody/${id}`);
  return "تم رفع المرفق";
});
