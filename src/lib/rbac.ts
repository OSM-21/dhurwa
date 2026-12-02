// الصلاحيات — تُطبّق في الخادم فقط.
// 1) assertModule / assertRole: هل يحق للدور تنفيذ العملية؟
// 2) دوال *Scope: شرط WHERE يقيّد البيانات بقسم/فرع المستخدم، فلا تُقرأ بيانات خارج نطاقه حتى لو غيّر الرابط.
import { eq, inArray, sql, type SQL } from "drizzle-orm";
import { db, schema } from "@/db";
import type { SessionUser } from "./auth";

export type Role = (typeof schema.roleEnum.enumValues)[number];

export const ROLE_LABELS: Record<Role, string> = {
  ADMIN: "مدير النظام",
  DEPT_MANAGER: "مدير قسم",
  HR: "الموارد البشرية",
  FINANCE: "المالية",
  OPERATIONS: "العمليات",
  BRANCH_MANAGER: "مدير فرع",
};

export type Module = "custody" | "budgets" | "crm" | "items" | "documents" | "dev";

// من يدخل أي وحدة
export const MODULE_ACCESS: Record<Module, Role[]> = {
  custody: ["ADMIN", "DEPT_MANAGER", "HR"],
  budgets: ["ADMIN", "DEPT_MANAGER", "FINANCE"],
  crm: ["ADMIN", "OPERATIONS", "BRANCH_MANAGER"],
  items: ["ADMIN", "DEPT_MANAGER", "HR", "FINANCE", "OPERATIONS", "BRANCH_MANAGER"],
  documents: ["ADMIN", "DEPT_MANAGER", "HR", "FINANCE", "OPERATIONS", "BRANCH_MANAGER"],
  dev: ["ADMIN", "DEPT_MANAGER"],
};

export class ForbiddenError extends Error {
  constructor(message = "ليس لديك صلاحية لتنفيذ هذه العملية") {
    super(message);
    this.name = "ForbiddenError";
  }
}

export class AppError extends Error {
  constructor(message: string) {
    super(message);
    this.name = "AppError";
  }
}

export function canAccess(user: SessionUser, module: Module) {
  return MODULE_ACCESS[module].includes(user.role);
}

export function assertModule(user: SessionUser, module: Module) {
  if (!canAccess(user, module)) throw new ForbiddenError();
}

export function hasRole(user: SessionUser, ...roles: Role[]) {
  return roles.includes(user.role);
}

export function assertRole(user: SessionUser, ...roles: Role[]) {
  if (!hasRole(user, ...roles)) throw new ForbiddenError();
}

// شرط مستحيل: يرجع صفر نتائج (لمن ليس له قسم أو فرع)
const NONE = sql`false`;

// ---------- نطاقات البيانات ----------

/** العهد: مدير القسم يرى عهد قسمه فقط، HR والمدير يرون الكل */
export function custodyScope(user: SessionUser): SQL | undefined {
  if (hasRole(user, "ADMIN", "HR")) return undefined;
  if (user.role === "DEPT_MANAGER" && user.departmentId) return eq(schema.custodies.departmentId, user.departmentId);
  return NONE;
}

/** الميزانيات: مدير القسم يرى ميزانية قسمه، المالية والمدير يرون الكل */
export function budgetScope(user: SessionUser): SQL | undefined {
  if (hasRole(user, "ADMIN", "FINANCE")) return undefined;
  if (user.role === "DEPT_MANAGER" && user.departmentId) return eq(schema.budgets.departmentId, user.departmentId);
  return NONE;
}

/** التذاكر: مدير الفرع يرى تذاكر فرعه فقط */
export function ticketScope(user: SessionUser): SQL | undefined {
  if (hasRole(user, "ADMIN", "OPERATIONS")) return undefined;
  if (user.role === "BRANCH_MANAGER" && user.branchId) return eq(schema.tickets.branchId, user.branchId);
  return NONE;
}

export function opsActionScope(user: SessionUser): SQL | undefined {
  if (hasRole(user, "ADMIN", "OPERATIONS")) return undefined;
  if (user.role === "BRANCH_MANAGER" && user.branchId) return eq(schema.operationalActions.branchId, user.branchId);
  return NONE;
}

export function ratingScope(user: SessionUser): SQL | undefined {
  if (hasRole(user, "ADMIN", "OPERATIONS")) return undefined;
  if (user.role === "BRANCH_MANAGER" && user.branchId) return eq(schema.ratings.branchId, user.branchId);
  return NONE;
}

/** الأصناف: كل قسم يرى فقط الأصناف المربوطة به في item_departments */
export function itemScope(user: SessionUser): SQL | undefined {
  if (user.role === "ADMIN") return undefined;
  if (!user.departmentId) return NONE;
  // IN (subquery): الأصناف المربوطة بقسم المستخدم في جدول الربط
  return inArray(
    schema.items.id,
    db.select({ id: schema.itemDepartments.itemId }).from(schema.itemDepartments).where(eq(schema.itemDepartments.departmentId, user.departmentId)),
  );
}

/** طلبات التطوير: مدير القسم يرى طلبات قسمه، مدير النظام (مدير التقنية) يرى الكل */
export function devScope(user: SessionUser): SQL | undefined {
  if (user.role === "ADMIN") return undefined;
  if (user.role === "DEPT_MANAGER" && user.departmentId) return eq(schema.devRequests.departmentId, user.departmentId);
  return NONE;
}
