// «ما الذي ينتظرني؟» — مصدر واحد لشارات القائمة الجانبية والصفحة الرئيسية
import "server-only";
import { cache } from "react";
import { and, count, eq, inArray, isNull, sql } from "drizzle-orm";
import { db, schema as s } from "@/db";
import type { SessionUser } from "./auth";
import type { Module } from "./rbac";

export type Task = { module: Module; label: string; hint: string; count: number; href: string; mine: boolean };

async function n(q: Promise<{ n: number }[]>) {
  return (await q)[0]?.n ?? 0;
}

export const getTasks = cache(async (user: SessionUser): Promise<Task[]> => {
  const dept = user.departmentId ?? -1;
  const branch = user.branchId ?? -1;
  const t: Task[] = [];
  switch (user.role) {
    case "HR":
      t.push(
        { module: "custody", mine: true, label: "طلبات عهد تنتظر الاعتماد", hint: "راجع الطلب ثم اعتمده أو ارفضه بسبب", href: "/custody?status=NEW", count: await n(db.select({ n: count() }).from(s.custodies).where(eq(s.custodies.status, "NEW"))) },
        { module: "custody", mine: true, label: "عهد معتمدة تنتظر التسليم", hint: "سلّم العهدة للموظف وأرفق صورة الاستلام", href: "/custody?status=HR_APPROVED", count: await n(db.select({ n: count() }).from(s.custodies).where(eq(s.custodies.status, "HR_APPROVED"))) },
        { module: "custody", mine: true, label: "عهد مُرجعة تنتظر الإغلاق", hint: "تأكد من حالة العهدة ثم أغلقها", href: "/custody?status=RETURNED", count: await n(db.select({ n: count() }).from(s.custodies).where(eq(s.custodies.status, "RETURNED"))) },
      );
      break;
    case "DEPT_MANAGER":
      t.push(
        {
          module: "budgets", mine: true, label: "استثناءات ميزانية تنتظر اعتمادك", hint: "صرف فوق حد البند في قسمك", href: "/budgets/exceptions",
          count: await n(db.select({ n: count() }).from(s.budgetExceptions)
            .innerJoin(s.budgetItems, eq(s.budgetItems.id, s.budgetExceptions.itemId))
            .innerJoin(s.budgets, eq(s.budgets.id, s.budgetItems.budgetId))
            .where(and(eq(s.budgetExceptions.status, "PENDING_MANAGER"), eq(s.budgets.departmentId, dept)))),
        },
        { module: "dev", mine: true, label: "طلبات تطوير تنتظر اعتمادك", hint: "اعتمدها لترسل لمدير التقنية", href: "/dev-requests", count: await n(db.select({ n: count() }).from(s.devRequests).where(and(eq(s.devRequests.status, "PENDING_MANAGER"), eq(s.devRequests.departmentId, dept)))) },
        { module: "custody", mine: false, label: "طلبات عهد لقسمك عند الموارد البشرية", hint: "للمتابعة فقط", href: "/custody", count: await n(db.select({ n: count() }).from(s.custodies).where(and(eq(s.custodies.departmentId, dept), inArray(s.custodies.status, ["NEW", "HR_APPROVED"])))) },
      );
      break;
    case "FINANCE":
      t.push(
        { module: "budgets", mine: true, label: "استثناءات تنتظر المالية", hint: "بعد اعتمادك تنتقل للإدارة", href: "/budgets/exceptions", count: await n(db.select({ n: count() }).from(s.budgetExceptions).where(eq(s.budgetExceptions.status, "PENDING_FINANCE"))) },
        { module: "budgets", mine: true, label: "طلبات ميزانية السنة القادمة", hint: "اعتمادها ينشئ الميزانية تلقائياً", href: "/budgets/plans", count: await n(db.select({ n: count() }).from(s.budgetPlans).where(eq(s.budgetPlans.status, "SUBMITTED"))) },
      );
      break;
    case "ADMIN":
      t.push(
        { module: "budgets", mine: true, label: "استثناءات تنتظر اعتماد الإدارة", hint: "الاعتماد النهائي يسجّل المصروف", href: "/budgets/exceptions", count: await n(db.select({ n: count() }).from(s.budgetExceptions).where(eq(s.budgetExceptions.status, "PENDING_ADMIN"))) },
        { module: "dev", mine: true, label: "طلبات تطوير تنتظر مدير التقنية", hint: "اعتمادك يجعلها جاهزة للتطوير", href: "/dev-requests", count: await n(db.select({ n: count() }).from(s.devRequests).where(eq(s.devRequests.status, "PENDING_TECH"))) },
        { module: "custody", mine: false, label: "طلبات عهد جديدة", hint: "عند الموارد البشرية", href: "/custody?status=NEW", count: await n(db.select({ n: count() }).from(s.custodies).where(eq(s.custodies.status, "NEW"))) },
      );
      break;
    case "OPERATIONS":
      t.push(
        { module: "crm", mine: true, label: "تذاكر مفتوحة", hint: "عالجها وأغلقها", href: "/crm?status=OPEN", count: await n(db.select({ n: count() }).from(s.tickets).where(inArray(s.tickets.status, ["OPEN", "IN_PROGRESS"]))) },
        { module: "crm", mine: true, label: "ردود فروع تنتظر الإغلاق", hint: "راجع السبب والإجراء ثم أغلق", href: "/crm/actions", count: await n(db.select({ n: count() }).from(s.operationalActions).where(eq(s.operationalActions.status, "BRANCH_RESPONDED"))) },
        {
          module: "crm", mine: true, label: "تذاكر بتعويض بلا إجراء تشغيلي", hint: "ارفع إجراءً للفرع", href: "/crm?needsAction=1",
          count: await n(db.select({ n: count() }).from(s.tickets)
            .leftJoin(s.operationalActions, eq(s.operationalActions.ticketId, s.tickets.id))
            .where(and(eq(s.tickets.status, "CLOSED"), isNull(s.operationalActions.id),
              sql`exists (select 1 from ${s.compensations} where ${s.compensations.ticketId} = ${s.tickets.id})`))),
        },
      );
      break;
    case "BRANCH_MANAGER":
      t.push(
        { module: "crm", mine: true, label: "إجراءات تشغيلية تنتظر ردك", hint: "اكتب السبب والإجراء المتخذ", href: "/crm/actions", count: await n(db.select({ n: count() }).from(s.operationalActions).where(and(eq(s.operationalActions.status, "SENT_TO_BRANCH"), eq(s.operationalActions.branchId, branch)))) },
        { module: "crm", mine: false, label: "تذاكر مفتوحة في فرعك", hint: "للمتابعة", href: "/crm", count: await n(db.select({ n: count() }).from(s.tickets).where(and(eq(s.tickets.branchId, branch), inArray(s.tickets.status, ["OPEN", "IN_PROGRESS"])))) },
      );
      break;
  }
  return t;
});

/** مجموع ما ينتظر المستخدم في كل وحدة (لشارات القائمة) */
export async function badgesByModule(user: SessionUser) {
  const out: Partial<Record<Module, number>> = {};
  for (const t of await getTasks(user)) if (t.mine) out[t.module] = (out[t.module] ?? 0) + t.count;
  return out;
}
