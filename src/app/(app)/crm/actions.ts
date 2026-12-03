"use server";
import { and, desc, eq, isNull } from "drizzle-orm";
import { revalidatePath } from "next/cache";
import { z } from "zod";
import { moneyAmount } from "@/lib/validation";
import { db, schema as s } from "@/db";
import { requireUser } from "@/lib/auth";
import { action, fdObject } from "@/lib/actions";
import { AppError, assertRole, ForbiddenError, opsActionScope } from "@/lib/rbac";
import { ORDER_RE } from "@/lib/crm-match";
import { notifyRoles } from "@/lib/notify";

const orderNo = z.string().trim().toUpperCase().regex(/^ORD-\d{3,}$/, "رقم الطلب بالشكل ORD-12345");

const revalidateCrm = () => revalidatePath("/crm", "layout");

// ---------- التذاكر ----------

export const createTicket = action(async (fd) => {
  const user = await requireUser();
  assertRole(user, "OPERATIONS", "ADMIN");
  const d = z
    .object({
      customerName: z.string().trim().min(2, "اسم العميل مطلوب"),
      phone: z.string().trim().regex(/^05\d{8}$/, "رقم الجوال بالشكل 05xxxxxxxx"),
      branchId: z.coerce.number().int().positive("اختر الفرع"),
      orderNumber: orderNo,
      type: z.enum(s.ticketTypeEnum.enumValues, { message: "اختر نوع الشكوى" }),
      description: z.string().trim().min(5, "اكتب تفاصيل الشكوى"),
    })
    .parse(fdObject(fd));

  const id = await db.transaction(async (tx) => {
    // العميل يُعرَّف برقم جواله (upsert)
    const [c] = await tx
      .insert(s.customers)
      .values({ name: d.customerName, phone: d.phone })
      .onConflictDoUpdate({ target: s.customers.phone, set: { name: d.customerName } })
      .returning();
    const [t] = await tx
      .insert(s.tickets)
      .values({ customerId: c.id, branchId: d.branchId, orderNumber: d.orderNumber, type: d.type, description: d.description, createdById: user.id })
      .returning();
    // ربط أي تقييم سابق بنفس رقم الطلب
    await tx.update(s.ratings).set({ ticketId: t.id }).where(and(eq(s.ratings.orderNumber, d.orderNumber), isNull(s.ratings.ticketId)));
    return t.id;
  });
  revalidateCrm();
  return `تم إنشاء التذكرة #${id}`;
});

export const setTicketStatus = action(async (fd) => {
  const user = await requireUser();
  assertRole(user, "OPERATIONS", "ADMIN");
  const id = Number(fd.get("id"));
  const status = z.enum(s.ticketStatusEnum.enumValues).parse(fd.get("status"));
  const t = await db.query.tickets.findFirst({ where: eq(s.tickets.id, id), with: { opsAction: true } });
  if (!t) throw new AppError("التذكرة غير موجودة");
  // الانتقالات المسموحة: مفتوحة ← قيد المعالجة ← مغلقة، وإعادة الفتح فقط إن لم يُرفع إجراء تشغيلي
  const allowed: Record<string, string[]> = { OPEN: ["IN_PROGRESS", "CLOSED"], IN_PROGRESS: ["CLOSED"], CLOSED: ["IN_PROGRESS"] };
  if (!allowed[t.status].includes(status)) throw new AppError("انتقال غير مسموح لحالة التذكرة");
  if (t.status === "CLOSED" && t.opsAction) throw new AppError("لا يمكن إعادة فتح تذكرة رُفع عليها إجراء تشغيلي");
  await db.update(s.tickets).set({ status, closedAt: status === "CLOSED" ? new Date() : null }).where(eq(s.tickets.id, id));
  revalidateCrm();
  return "تم تحديث الحالة";
});

export const addCompensation = action(async (fd) => {
  const user = await requireUser();
  assertRole(user, "OPERATIONS", "ADMIN");
  const d = z
    .object({
      ticketId: z.coerce.number().int(),
      type: z.enum(s.compensationTypeEnum.enumValues, { message: "اختر نوع التعويض" }),
      value: moneyAmount(100_000),
    })
    .parse(fdObject(fd));
  const t = await db.query.tickets.findFirst({ where: eq(s.tickets.id, d.ticketId) });
  if (!t) throw new AppError("التذكرة غير موجودة");
  if (t.status === "CLOSED") throw new AppError("لا يمكن إضافة تعويض لتذكرة مغلقة");
  await db.insert(s.compensations).values(d);
  revalidateCrm();
  return "تمت إضافة التعويض";
});

// ---------- التقييمات ----------

export const addRating = action(async (fd) => {
  const user = await requireUser();
  assertRole(user, "OPERATIONS", "ADMIN");
  const raw = fdObject(fd);
  const d = z
    .object({
      source: z.enum(["APP", "GOOGLE_MAPS"]),
      orderNumber: z.string().trim().toUpperCase().optional(),
      branchId: z.coerce.number().int().positive("اختر الفرع"),
      score: z.coerce.number().int().min(1).max(5),
      comment: z.string().trim().optional(),
      reviewer: z.string().trim().optional(),
    })
    .parse(raw);
  if (d.source === "APP") orderNo.parse(d.orderNumber ?? "");
  // تقييم Google: إن ذُكر رقم الطلب في النص نستخرجه
  const order = d.orderNumber || d.comment?.match(ORDER_RE)?.[0]?.toUpperCase() || null;
  const ticket = order ? await db.query.tickets.findFirst({ where: eq(s.tickets.orderNumber, order), orderBy: desc(s.tickets.createdAt) }) : null;
  await db.insert(s.ratings).values({ ...d, orderNumber: order, ticketId: ticket?.id ?? null });
  revalidateCrm();
  return ticket ? `تم الحفظ والربط بالتذكرة #${ticket.id} عبر رقم الطلب` : "تم حفظ التقييم";
});

export const linkRating = action(async (fd) => {
  const user = await requireUser();
  assertRole(user, "OPERATIONS", "ADMIN");
  const ratingId = Number(fd.get("ratingId"));
  const ticketId = Number(fd.get("ticketId"));
  const t = await db.query.tickets.findFirst({ where: eq(s.tickets.id, ticketId) });
  if (!t) throw new AppError("التذكرة غير موجودة");
  const [r] = await db.update(s.ratings).set({ ticketId }).where(eq(s.ratings.id, ratingId)).returning();
  if (!r) throw new AppError("التقييم غير موجود");
  revalidateCrm();
  return `تم ربط التقييم بالتذكرة #${ticketId}`;
});

// ---------- الإجراء التشغيلي: العمليات ← الفرع ← العمليات ----------

export const raiseOpsAction = action(async (fd) => {
  const user = await requireUser();
  assertRole(user, "OPERATIONS", "ADMIN");
  const ticketId = Number(fd.get("ticketId"));
  const request = z.string().trim().min(5, "اكتب المطلوب من الفرع").parse(fd.get("request"));
  const t = await db.query.tickets.findFirst({ where: eq(s.tickets.id, ticketId), with: { compensations: true, opsAction: true } });
  if (!t) throw new AppError("التذكرة غير موجودة");
  // الشرط من المتطلبات: بعد إغلاق تذكرة فيها تعويض
  if (t.status !== "CLOSED") throw new AppError("يجب إغلاق التذكرة أولاً");
  if (!t.compensations.length) throw new AppError("الإجراء التشغيلي فقط للتذاكر التي فيها تعويض");
  if (t.opsAction) throw new AppError("يوجد إجراء تشغيلي لهذه التذكرة مسبقاً");
  await db.transaction(async (tx) => {
    await tx.insert(s.operationalActions).values({ ticketId, branchId: t.branchId, request, raisedById: user.id });
    await notifyRoles(tx, ["BRANCH_MANAGER"], `إجراء تشغيلي جديد على الطلب ${t.orderNumber}`, `/crm/${ticketId}`, { branchId: t.branchId });
  });
  revalidateCrm();
  return "تم رفع الإجراء للفرع";
});

export const respondOpsAction = action(async (fd) => {
  const user = await requireUser();
  assertRole(user, "BRANCH_MANAGER", "ADMIN");
  const d = z
    .object({
      id: z.coerce.number().int(),
      rootCause: z.string().trim().min(5, "اكتب السبب"),
      actionTaken: z.string().trim().min(5, "اكتب الإجراء المتخذ"),
    })
    .parse(fdObject(fd));
  await db.transaction(async (tx) => {
    // النطاق: مدير الفرع لا يرد إلا على إجراءات فرعه
    const [a] = await tx.select().from(s.operationalActions).where(and(eq(s.operationalActions.id, d.id), opsActionScope(user))).for("update");
    if (!a) throw new ForbiddenError("الإجراء غير موجود أو ليس لفرعك");
    if (a.status !== "SENT_TO_BRANCH") throw new AppError("تم الرد على هذا الإجراء مسبقاً");
    await tx
      .update(s.operationalActions)
      .set({ rootCause: d.rootCause, actionTaken: d.actionTaken, status: "BRANCH_RESPONDED", respondedById: user.id, respondedAt: new Date() })
      .where(eq(s.operationalActions.id, d.id));
    await notifyRoles(tx, ["OPERATIONS"], `رد الفرع على الإجراء التشغيلي للتذكرة #${a.ticketId}`, `/crm/${a.ticketId}`);
  });
  revalidateCrm();
  return "تم إرسال الرد للعمليات";
});

export const closeOpsAction = action(async (fd) => {
  const user = await requireUser();
  assertRole(user, "OPERATIONS", "ADMIN");
  const id = Number(fd.get("id"));
  const decision = z.enum(["close", "return"], { message: "قرار غير صالح" }).parse(fd.get("decision"));
  const note = String(fd.get("note") ?? "").trim();
  await db.transaction(async (tx) => {
    const [a] = await tx.select().from(s.operationalActions).where(eq(s.operationalActions.id, id)).for("update");
    if (!a || a.status !== "BRANCH_RESPONDED") throw new AppError("الإجراء ليس بانتظار الإغلاق");
    if (decision === "return") {
      if (!note) throw new AppError("اكتب سبب الإعادة");
      await tx
        .update(s.operationalActions)
        .set({ status: "SENT_TO_BRANCH", request: `${a.request}\n— ملاحظة العمليات: ${note}` })
        .where(eq(s.operationalActions.id, id));
      await notifyRoles(tx, ["BRANCH_MANAGER"], `أُعيد الإجراء التشغيلي للتذكرة #${a.ticketId} لاستكمال الرد`, `/crm/${a.ticketId}`, { branchId: a.branchId });
    } else {
      await tx.update(s.operationalActions).set({ status: "CLOSED", closedAt: new Date() }).where(eq(s.operationalActions.id, id));
    }
  });
  revalidateCrm();
  return decision === "return" ? "أُعيد للفرع" : "تم إغلاق الإجراء";
});
