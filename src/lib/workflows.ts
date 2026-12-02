// آلات الحالات لكل الوحدات — منطق صافٍ بدون قاعدة بيانات، فيسهل اختباره وشرحه.
// كل انتقال يحدد: الحالات المسموح الانتقال منها، الحالة الجديدة، والأدوار المسموح لها.
import type { Role } from "./rbac";

export type Transition<S extends string> = {
  label: string;
  from: S[];
  to: S;
  roles: Role[];
  requiresNote?: boolean; // سبب إلزامي (مثل الرفض)
  tone?: "primary" | "danger" | "neutral";
};

// ---------- العهد ----------
export type CustodyStatus = "NEW" | "HR_APPROVED" | "DELIVERED" | "RETURNED" | "CLOSED" | "REJECTED";

export type CustodyAction = "approve" | "deliver" | "return" | "close" | "reject";

export const CUSTODY_TRANSITIONS: Record<CustodyAction, Transition<CustodyStatus>> = {
  approve: { label: "اعتماد", from: ["NEW"], to: "HR_APPROVED", roles: ["HR", "ADMIN"], tone: "primary" },
  deliver: { label: "تسليم وتفعيل", from: ["HR_APPROVED"], to: "DELIVERED", roles: ["HR", "ADMIN"], tone: "primary" },
  return: { label: "تسجيل الإرجاع", from: ["DELIVERED"], to: "RETURNED", roles: ["HR", "ADMIN"], tone: "neutral" },
  close: { label: "إغلاق", from: ["RETURNED"], to: "CLOSED", roles: ["HR", "ADMIN"], tone: "neutral" },
  reject: { label: "رفض", from: ["NEW", "HR_APPROVED"], to: "REJECTED", roles: ["HR", "ADMIN"], requiresNote: true, tone: "danger" },
};

// ---------- استثناءات الميزانية: مدير القسم ← المالية ← الإدارة ----------
export type ExceptionStatus = "PENDING_MANAGER" | "PENDING_FINANCE" | "PENDING_ADMIN" | "APPROVED" | "REJECTED";

export const EXCEPTION_NEXT: Record<"PENDING_MANAGER" | "PENDING_FINANCE" | "PENDING_ADMIN", { next: ExceptionStatus; role: Role }> = {
  PENDING_MANAGER: { next: "PENDING_FINANCE", role: "DEPT_MANAGER" },
  PENDING_FINANCE: { next: "PENDING_ADMIN", role: "FINANCE" },
  PENDING_ADMIN: { next: "APPROVED", role: "ADMIN" },
};

export function isPendingException(s: ExceptionStatus): s is keyof typeof EXCEPTION_NEXT {
  return s in EXCEPTION_NEXT;
}

// ---------- الإجراء التشغيلي: العمليات ← الفرع ← العمليات ----------
export type OpsStatus = "SENT_TO_BRANCH" | "BRANCH_RESPONDED" | "CLOSED";

// ---------- طلبات التطوير ----------
export type DevStatus = "DRAFT" | "PENDING_MANAGER" | "PENDING_TECH" | "READY" | "REJECTED";

export type DevAction = "submit" | "managerApprove" | "techApprove" | "reject" | "backToDraft";

export const DEV_TRANSITIONS: Record<DevAction, Transition<DevStatus>> = {
  submit: { label: "إرسال للاعتماد", from: ["DRAFT"], to: "PENDING_MANAGER", roles: ["DEPT_MANAGER", "ADMIN"], tone: "primary" },
  managerApprove: { label: "اعتماد مدير القسم", from: ["PENDING_MANAGER"], to: "PENDING_TECH", roles: ["DEPT_MANAGER"], tone: "primary" },
  techApprove: { label: "اعتماد مدير التقنية", from: ["PENDING_TECH"], to: "READY", roles: ["ADMIN"], tone: "primary" },
  reject: { label: "رفض", from: ["PENDING_MANAGER", "PENDING_TECH"], to: "REJECTED", roles: ["DEPT_MANAGER", "ADMIN"], requiresNote: true, tone: "danger" },
  backToDraft: { label: "إعادة للمسودة للتعديل", from: ["PENDING_MANAGER"], to: "DRAFT", roles: ["DEPT_MANAGER"], tone: "neutral" },
};

/** هل يمكن تنفيذ الانتقال؟ يرجع null إن كان مسموحاً، أو رسالة الخطأ */
export function checkTransition<S extends string>(t: Transition<S>, current: S, role: Role): string | null {
  if (!t.from.includes(current)) return `لا يمكن «${t.label}» والحالة الحالية لا تسمح بذلك`;
  if (!t.roles.includes(role)) return "ليس لديك صلاحية لهذا الإجراء";
  return null;
}

/** الإجراءات المتاحة لمستخدم على سجل بحالة معينة (لعرض الأزرار فقط — التحقق الفعلي في الخادم) */
export function availableActions<S extends string, K extends string>(
  map: Record<K, Transition<S>>,
  current: S,
  role: Role,
): K[] {
  return (Object.keys(map) as K[]).filter((k) => checkTransition(map[k], current, role) === null);
}
