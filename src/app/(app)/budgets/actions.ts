"use server";
import { and, eq, inArray, notInArray } from "drizzle-orm";
import { revalidatePath } from "next/cache";
import { z } from "zod";
import { moneyAmount } from "@/lib/validation";
import { db, schema as s } from "@/db";
import { requireUser, type SessionUser } from "@/lib/auth";
import { action, fdObject } from "@/lib/actions";
import { AppError, assertRole, ForbiddenError } from "@/lib/rbac";
import { recordExpense, recordExpenseTx } from "@/lib/budget";
import { EXCEPTION_NEXT, isPendingException } from "@/lib/workflows";
import { EXCEPTION_STATUS } from "@/lib/labels";
import { notifyRoles, notifyUsers } from "@/lib/notify";

const amount = moneyAmount();
const Decision = z.enum(["approve", "reject"], { message: "قرار غير صالح" });

/** هل يحق للمستخدم العمل على ميزانية هذا القسم؟ */
async function assertBudgetAccess(user: SessionUser, budgetId: number) {
  const b = await db.query.budgets.findFirst({ where: eq(s.budgets.id, budgetId) });
  if (!b) throw new AppError("الميزانية غير موجودة");
  if (user.role === "DEPT_MANAGER" && b.departmentId !== user.departmentId) throw new ForbiddenError();
  if (!["ADMIN", "FINANCE", "DEPT_MANAGER"].includes(user.role)) throw new ForbiddenError();
  return b;
}

async function itemWithBudget(itemId: number) {
  const item = await db.query.budgetItems.findFirst({ where: eq(s.budgetItems.id, itemId), with: { budget: true } });
  if (!item) throw new AppError("البند غير موجود");
  return item;
}

// ---------- إنشاء ميزانية وبنود (المالية/الإدارة) ----------

export const createBudget = action(async (fd) => {
  const user = await requireUser();
  assertRole(user, "FINANCE", "ADMIN");
  const d = z.object({ departmentId: z.coerce.number().int().positive("اختر القسم"), year: z.coerce.number().int().min(2020).max(2100) }).parse(fdObject(fd));
  const exists = await db.query.budgets.findFirst({ where: and(eq(s.budgets.departmentId, d.departmentId), eq(s.budgets.year, d.year)) });
  if (exists) throw new AppError("يوجد ميزانية لهذا القسم في نفس السنة");
  await db.insert(s.budgets).values(d);
  revalidatePath("/budgets");
  return "تم إنشاء الميزانية";
});

export const addBudgetItem = action(async (fd) => {
  const user = await requireUser();
  assertRole(user, "FINANCE", "ADMIN");
  const d = z.object({ budgetId: z.coerce.number().int(), name: z.string().trim().min(2, "اسم البند مطلوب").max(120), approvedAmount: amount }).parse(fdObject(fd));
  const b = await assertBudgetAccess(user, d.budgetId);
  if (b.status === "CLOSED") throw new AppError("الميزانية مقفلة");
  const dup = await db.query.budgetItems.findFirst({ where: and(eq(s.budgetItems.budgetId, d.budgetId), eq(s.budgetItems.name, d.name)) });
  if (dup) throw new AppError("يوجد بند بنفس الاسم");
  await db.insert(s.budgetItems).values(d);
  revalidatePath(`/budgets/${d.budgetId}`);
  return "تمت إضافة البند";
});

// ---------- الصرف ----------

const ExpenseSchema = z.object({
  itemId: z.coerce.number().int().positive("اختر البند"),
  amount,
  description: z.string().trim().min(3, "وصف المصروف مطلوب"),
});

export const createExpense = action(async (fd) => {
  const user = await requireUser();
  assertRole(user, "FINANCE", "ADMIN", "DEPT_MANAGER");
  const d = ExpenseSchema.parse(fdObject(fd));
  const item = await itemWithBudget(d.itemId);
  await assertBudgetAccess(user, item.budgetId);
  await recordExpense({ ...d, userId: user.id }); // يرمي OverBudgetError إن تجاوز
  revalidatePath(`/budgets/${item.budgetId}`);
  return "تم تسجيل المصروف";
});

// ---------- الاستثناءات: مدير القسم ← المالية ← الإدارة ----------

export const requestException = action(async (fd) => {
  const user = await requireUser();
  assertRole(user, "FINANCE", "ADMIN", "DEPT_MANAGER");
  const d = ExpenseSchema.extend({ reason: z.string().trim().min(5, "اكتب سبب الاستثناء") }).parse(fdObject(fd));
  const item = await itemWithBudget(d.itemId);
  await assertBudgetAccess(user, item.budgetId);
  if (item.budget.status === "CLOSED") throw new AppError("الميزانية مقفلة");

  await db.transaction(async (tx) => {
    // نفس القفل المستخدم في الإقفال: يمنع رفع استثناء على ميزانية تُقفل في نفس اللحظة
    const [b] = await tx.select().from(s.budgets).where(eq(s.budgets.id, item.budgetId)).for("update");
    if (b.status === "CLOSED") throw new AppError("الميزانية مقفلة");
    const [ex] = await tx.insert(s.budgetExceptions).values({ ...d, requestedById: user.id }).returning();
    // إن كان مقدم الطلب هو مدير القسم نفسه، تُعتمد مرحلته تلقائياً ويُسجَّل ذلك
    if (user.role === "DEPT_MANAGER") {
      await tx.update(s.budgetExceptions).set({ status: "PENDING_FINANCE" }).where(eq(s.budgetExceptions.id, ex.id));
      await tx.insert(s.exceptionEvents).values({ exceptionId: ex.id, fromStatus: "PENDING_MANAGER", toStatus: "PENDING_FINANCE", actorId: user.id, note: "اعتماد تلقائي — مقدم الطلب هو مدير القسم" });
      await notifyRoles(tx, ["FINANCE"], `استثناء ميزانية بانتظار اعتمادك: ${d.description}`, "/budgets/exceptions");
    } else {
      await notifyRoles(tx, ["DEPT_MANAGER"], `استثناء ميزانية بانتظار اعتمادك: ${d.description}`, "/budgets/exceptions", { departmentId: item.budget.departmentId });
    }
  });
  revalidatePath("/budgets/exceptions");
  revalidatePath(`/budgets/${item.budgetId}`);
  return "تم رفع طلب الاستثناء";
});

export const decideException = action(async (fd) => {
  const user = await requireUser();
  const id = Number(fd.get("id"));
  // القيمة مقيّدة: أي قيمة غير approve/reject تُرفض (كانت تُعامل كرفض بدون سبب)
  const decision = Decision.parse(fd.get("decision"));
  const note = String(fd.get("note") ?? "").trim() || null;
  if (decision === "reject" && !note) throw new AppError("سبب الرفض مطلوب");

  const msg = await db.transaction(async (tx) => {
    const [ex] = await tx.select().from(s.budgetExceptions).where(eq(s.budgetExceptions.id, id)).for("update");
    if (!ex) throw new AppError("الطلب غير موجود");
    if (!isPendingException(ex.status)) throw new AppError("الطلب ليس بانتظار اعتماد");
    const stage = EXCEPTION_NEXT[ex.status];
    const item = await tx.query.budgetItems.findFirst({ where: eq(s.budgetItems.id, ex.itemId), with: { budget: true } });
    // صاحب المرحلة فقط: مدير نفس القسم، ثم المالية، ثم الإدارة
    if (user.role !== stage.role) throw new ForbiddenError(`هذه المرحلة بانتظار: ${EXCEPTION_STATUS[ex.status][0].replace("بانتظار ", "")}`);
    if (stage.role === "DEPT_MANAGER" && user.departmentId !== item!.budget.departmentId) throw new ForbiddenError();

    const to = decision === "approve" ? stage.next : "REJECTED";
    await tx.update(s.budgetExceptions).set({ status: to }).where(eq(s.budgetExceptions.id, id));
    await tx.insert(s.exceptionEvents).values({ exceptionId: id, fromStatus: ex.status, toStatus: to, actorId: user.id, note });

    if (to === "APPROVED") {
      // الاعتماد النهائي: يُسجّل المصروف تلقائياً مرتبطاً بالاستثناء (يتجاوز الحد بشكل مصرّح)
      await recordExpenseTx(tx, { itemId: ex.itemId, amount: ex.amount, description: `${ex.description} (استثناء #${ex.id})`, userId: user.id, exceptionId: ex.id });
    }
    await notifyUsers(tx, [ex.requestedById], `طلب الاستثناء «${ex.description}»: ${EXCEPTION_STATUS[to][0]}`, "/budgets/exceptions");
    if (to === "PENDING_FINANCE") await notifyRoles(tx, ["FINANCE"], `استثناء بانتظار اعتمادك: ${ex.description}`, "/budgets/exceptions");
    if (to === "PENDING_ADMIN") await notifyRoles(tx, ["ADMIN"], `استثناء بانتظار اعتماد الإدارة: ${ex.description}`, "/budgets/exceptions");
    return to === "APPROVED" ? "تم الاعتماد النهائي وتسجيل المصروف" : to === "REJECTED" ? "تم رفض الطلب" : `تم الاعتماد — ${EXCEPTION_STATUS[to][0]}`;
  });
  revalidatePath("/budgets", "layout");
  return msg;
});

// ---------- إضافي: إقفال السنة وطلب ميزانية السنة القادمة ----------

export const closeBudget = action(async (fd) => {
  const user = await requireUser();
  assertRole(user, "FINANCE", "ADMIN");
  const id = Number(fd.get("id"));
  await db.transaction(async (tx) => {
    // قفل صف الميزانية: طلب استثناء جديد على نفس الميزانية ينتظر حتى ينتهي الإقفال (ثم يرى أنها مقفلة)
    const [b] = await tx.select().from(s.budgets).where(eq(s.budgets.id, id)).for("update");
    if (!b) throw new AppError("الميزانية غير موجودة");
    if (b.status === "CLOSED") throw new AppError("الميزانية مقفلة مسبقاً");
    const pending = await tx
      .select({ id: s.budgetExceptions.id })
      .from(s.budgetExceptions)
      .innerJoin(s.budgetItems, eq(s.budgetItems.id, s.budgetExceptions.itemId))
      .where(and(eq(s.budgetItems.budgetId, id), inArray(s.budgetExceptions.status, ["PENDING_MANAGER", "PENDING_FINANCE", "PENDING_ADMIN"])));
    if (pending.length) throw new AppError("لا يمكن الإقفال: توجد طلبات استثناء معلقة على هذه الميزانية");
    await tx.update(s.budgets).set({ status: "CLOSED", closedAt: new Date() }).where(eq(s.budgets.id, id));
  });
  revalidatePath("/budgets", "layout");
  return "تم إقفال السنة — لا يمكن الصرف منها بعد الآن";
});

/** إقفال كل ميزانيات سنة دفعة واحدة */
export const closeYear = action(async (fd) => {
  const user = await requireUser();
  assertRole(user, "FINANCE", "ADMIN");
  const year = Number(fd.get("year"));
  // نفس قاعدة إقفال ميزانية واحدة: لا إقفال مع طلبات استثناء معلقة
  const blocked = await db
    .selectDistinct({ budgetId: s.budgetItems.budgetId, dept: s.departments.name })
    .from(s.budgetExceptions)
    .innerJoin(s.budgetItems, eq(s.budgetItems.id, s.budgetExceptions.itemId))
    .innerJoin(s.budgets, eq(s.budgets.id, s.budgetItems.budgetId))
    .innerJoin(s.departments, eq(s.departments.id, s.budgets.departmentId))
    .where(and(eq(s.budgets.year, year), inArray(s.budgetExceptions.status, ["PENDING_MANAGER", "PENDING_FINANCE", "PENDING_ADMIN"])));
  const blockedIds = blocked.map((b) => b.budgetId);
  const rows = await db
    .update(s.budgets)
    .set({ status: "CLOSED", closedAt: new Date() })
    .where(and(eq(s.budgets.year, year), eq(s.budgets.status, "OPEN"), blockedIds.length ? notInArray(s.budgets.id, blockedIds) : undefined))
    .returning();
  revalidatePath("/budgets", "layout");
  const skipped = blocked.length ? ` — لم تُقفل ميزانيات: ${blocked.map((b) => b.dept).join("، ")} لوجود استثناءات معلقة` : "";
  return `تم إقفال ${rows.length} ميزانية لسنة ${year}${skipped}`;
});

const PlanItems = z
  .array(z.object({ name: z.string().trim().min(2, "اسم البند قصير"), amount: moneyAmount(), justification: z.string().trim().default("") }))
  .min(1, "أضف بنداً واحداً على الأقل");

export const submitBudgetPlan = action(async (fd) => {
  const user = await requireUser();
  assertRole(user, "DEPT_MANAGER");
  if (!user.departmentId) throw new ForbiddenError();
  const year = Number(fd.get("year"));
  if (year !== new Date().getFullYear() + 1) throw new AppError("طلب الميزانية للسنة القادمة فقط");
  const names = fd.getAll("name").map(String);
  const amounts = fd.getAll("amount").map(String);
  const just = fd.getAll("justification").map(String);
  const items = PlanItems.parse(
    names.map((n, i) => ({ name: n, amount: amounts[i], justification: just[i] })).filter((r) => r.name.trim() || r.amount),
  );
  const existing = await db.query.budgetPlans.findFirst({ where: and(eq(s.budgetPlans.departmentId, user.departmentId), eq(s.budgetPlans.year, year)) });
  if (existing && existing.status !== "REJECTED") throw new AppError("تم تقديم طلب لهذه السنة مسبقاً");
  await db.transaction(async (tx) => {
    if (existing) await tx.delete(s.budgetPlans).where(eq(s.budgetPlans.id, existing.id));
    await tx.insert(s.budgetPlans).values({ departmentId: user.departmentId!, year, items, submittedById: user.id });
    await notifyRoles(tx, ["FINANCE"], `طلب ميزانية ${year} من قسم ${user.departmentName}`, "/budgets/plans");
  });
  revalidatePath("/budgets/plans");
  return "تم تقديم طلب الميزانية للمالية";
});

/** اعتماد طلب الميزانية يُنشئ ميزانية السنة الجديدة وبنودها تلقائياً */
export const decideBudgetPlan = action(async (fd) => {
  const user = await requireUser();
  assertRole(user, "FINANCE", "ADMIN");
  const id = Number(fd.get("id"));
  const decision = Decision.parse(fd.get("decision"));
  const plan = await db.query.budgetPlans.findFirst({ where: eq(s.budgetPlans.id, id) });
  if (!plan || plan.status !== "SUBMITTED") throw new AppError("الطلب غير متاح");
  await db.transaction(async (tx) => {
    await tx.update(s.budgetPlans).set({ status: decision === "approve" ? "APPROVED" : "REJECTED" }).where(eq(s.budgetPlans.id, id));
    if (decision === "approve") {
      const [b] = await tx.insert(s.budgets).values({ departmentId: plan.departmentId, year: plan.year }).onConflictDoNothing().returning();
      if (!b) throw new AppError("توجد ميزانية لهذه السنة مسبقاً");
      await tx.insert(s.budgetItems).values(plan.items.map((i) => ({ budgetId: b.id, name: i.name, approvedAmount: i.amount })));
    }
    await notifyUsers(tx, [plan.submittedById], `طلب ميزانية ${plan.year}: ${decision === "approve" ? "معتمد" : "مرفوض"}`, "/budgets/plans");
  });
  revalidatePath("/budgets", "layout");
  return decision === "approve" ? `تم الاعتماد وإنشاء ميزانية ${plan.year}` : "تم الرفض";
});
