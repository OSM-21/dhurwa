"use server";
import { and, asc, eq } from "drizzle-orm";
import { revalidatePath } from "next/cache";
import { redirect } from "next/navigation";
import { z } from "zod";
import { db, schema as s } from "@/db";
import { requireUser } from "@/lib/auth";
import { action, fdObject } from "@/lib/actions";
import { AppError, assertModule, assertRole, devScope } from "@/lib/rbac";
import { generatePlan, refinePlan } from "@/lib/ai";
import { DEV_TRANSITIONS, checkTransition, type DevAction } from "@/lib/workflows";
import { DEV_STATUS } from "@/lib/labels";
import { notifyRoles, notifyUsers } from "@/lib/notify";

/** مدير القسم يكتب فكرة ← الذكاء الاصطناعي يحوّلها لخطة (هدف، خطوات، شاشات) */
export const createDevRequest = action(async (fd) => {
  const user = await requireUser();
  assertRole(user, "DEPT_MANAGER", "ADMIN");
  if (!user.departmentId) throw new AppError("حسابك غير مرتبط بقسم");
  const d = z
    .object({
      title: z.string().trim().min(4, "العنوان قصير").max(200),
      idea: z.string().trim().min(15, "اشرح الفكرة أو المشكلة بتفصيل أكثر (15 حرفاً على الأقل)").max(4000),
    })
    .parse(fdObject(fd));
  const { plan, source } = await generatePlan(d.title, d.idea);
  const [r] = await db.transaction(async (tx) => {
    const rows = await tx.insert(s.devRequests).values({ ...d, plan, aiSource: source, departmentId: user.departmentId!, createdById: user.id }).returning();
    await tx.insert(s.devRequestMessages).values([
      { requestId: rows[0].id, role: "user", content: d.idea },
      { requestId: rows[0].id, role: "assistant", content: "حوّلت فكرتك إلى خطة مبدئية (الهدف، الخطوات، الشاشات المتأثرة). اطلب أي تعديل قبل إرسالها للاعتماد." },
    ]);
    return rows;
  });
  revalidatePath("/dev-requests");
  redirect(`/dev-requests/${r.id}`);
});

/** إضافي: محادثة متعددة الرسائل لتعديل الخطة — فقط في حالة المسودة ومن صاحب الطلب */
export const chatOnPlan = action(async (fd) => {
  const user = await requireUser();
  assertModule(user, "dev");
  const id = Number(fd.get("id"));
  const message = z.string().trim().min(2, "اكتب طلب التعديل").max(2000).parse(fd.get("message"));
  const r = await db.query.devRequests.findFirst({
    where: and(eq(s.devRequests.id, id), devScope(user)),
    with: { messages: { orderBy: asc(s.devRequestMessages.createdAt) } },
  });
  if (!r) throw new AppError("الطلب غير موجود");
  if (r.status !== "DRAFT") throw new AppError("لا يمكن تعديل الخطة بعد إرسالها للاعتماد");
  if (r.createdById !== user.id) throw new AppError("فقط صاحب الطلب يعدّل الخطة");

  const history = r.messages.map((m) => ({ role: m.role as "user" | "assistant", content: m.content }));
  const res = await refinePlan(r.plan!, history, message);
  await db.transaction(async (tx) => {
    await tx.insert(s.devRequestMessages).values([
      { requestId: id, role: "user", content: message },
      { requestId: id, role: "assistant", content: res.reply },
    ]);
    await tx.update(s.devRequests).set({ plan: res.plan, aiSource: res.source, updatedAt: new Date() }).where(eq(s.devRequests.id, id));
  });
  revalidatePath(`/dev-requests/${id}`);
  return res.reply;
});

/** الانتقالات: إرسال ← اعتماد مدير القسم ← اعتماد مدير التقنية ← جاهز للتطوير */
export const transitionDevRequest = action(async (fd) => {
  const user = await requireUser();
  assertModule(user, "dev");
  const id = Number(fd.get("id"));
  const act = String(fd.get("act")) as DevAction;
  const note = String(fd.get("note") ?? "").trim() || null;
  const t = DEV_TRANSITIONS[act];
  if (!t) throw new AppError("إجراء غير معروف");
  if (t.requiresNote && !note) throw new AppError("السبب مطلوب");

  const to = await db.transaction(async (tx) => {
    const [r] = await tx.select().from(s.devRequests).where(and(eq(s.devRequests.id, id), devScope(user))).for("update");
    if (!r) throw new AppError("الطلب غير موجود");
    const err = checkTransition(t, r.status, user.role);
    if (err) throw new AppError(err);
    // قواعد إضافية: الإرسال من صاحب الطلب، واعتماد مدير القسم من مدير نفس القسم، والرفض حسب المرحلة
    if (act === "submit" && r.createdById !== user.id) throw new AppError("فقط صاحب الطلب يرسله للاعتماد");
    if ((act === "managerApprove" || act === "backToDraft") && user.departmentId !== r.departmentId) throw new AppError("ليس من قسمك");
    if (act === "reject") {
      if (r.status === "PENDING_MANAGER" && !(user.role === "DEPT_MANAGER" && user.departmentId === r.departmentId)) throw new AppError("الرفض في هذه المرحلة لمدير القسم");
      if (r.status === "PENDING_TECH" && user.role !== "ADMIN") throw new AppError("الرفض في هذه المرحلة لمدير التقنية");
    }
    await tx.update(s.devRequests).set({ status: t.to, rejectReason: t.to === "REJECTED" ? note : r.rejectReason, updatedAt: new Date() }).where(eq(s.devRequests.id, id));
    await tx.insert(s.devRequestEvents).values({ requestId: id, fromStatus: r.status, toStatus: t.to, actorId: user.id, note });
    await notifyUsers(tx, [r.createdById].filter((u) => u !== user.id), `طلب التطوير «${r.title}»: ${DEV_STATUS[t.to][0]}`, `/dev-requests/${id}`);
    if (t.to === "PENDING_TECH") await notifyRoles(tx, ["ADMIN"], `طلب تطوير بانتظار اعتماد مدير التقنية: ${r.title}`, `/dev-requests/${id}`);
    return t.to;
  });
  revalidatePath("/dev-requests", "layout");
  return `الحالة الآن: ${DEV_STATUS[to][0]}`;
});
