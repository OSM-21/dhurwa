// الترجمة العربية لكل القيم المخزنة + لون الشارة
export type Tone = "gray" | "blue" | "amber" | "green" | "red" | "violet" | "teal";

export const CUSTODY_STATUS: Record<string, [string, Tone]> = {
  NEW: ["جديد", "blue"],
  HR_APPROVED: ["معتمد من HR", "violet"],
  DELIVERED: ["مُسلّم (مُفعّل)", "green"],
  RETURNED: ["مُرجَع", "amber"],
  CLOSED: ["مغلق", "gray"],
  REJECTED: ["مرفوض", "red"],
};

export const EXCEPTION_STATUS: Record<string, [string, Tone]> = {
  PENDING_MANAGER: ["بانتظار مدير القسم", "amber"],
  PENDING_FINANCE: ["بانتظار المالية", "amber"],
  PENDING_ADMIN: ["بانتظار الإدارة", "amber"],
  APPROVED: ["معتمد", "green"],
  REJECTED: ["مرفوض", "red"],
};

export const BUDGET_STATUS: Record<string, [string, Tone]> = {
  OPEN: ["مفتوحة", "green"],
  CLOSED: ["مقفلة", "gray"],
};

export const PLAN_STATUS: Record<string, [string, Tone]> = {
  SUBMITTED: ["مقدَّم", "blue"],
  APPROVED: ["معتمد", "green"],
  REJECTED: ["مرفوض", "red"],
};

export const TICKET_STATUS: Record<string, [string, Tone]> = {
  OPEN: ["مفتوحة", "blue"],
  IN_PROGRESS: ["قيد المعالجة", "amber"],
  CLOSED: ["مغلقة", "gray"],
};

export const TICKET_TYPE: Record<string, string> = {
  QUALITY: "جودة المنتج",
  DELAY: "تأخير الطلب",
  MISSING_ITEM: "صنف ناقص",
  STAFF: "تعامل الموظفين",
  OTHER: "أخرى",
};

export const COMPENSATION_TYPE: Record<string, string> = {
  REFUND: "استرجاع مبلغ",
  COUPON: "كوبون خصم",
  FREE_ITEM: "صنف مجاني",
};

export const OPS_STATUS: Record<string, [string, Tone]> = {
  SENT_TO_BRANCH: ["بانتظار رد الفرع", "amber"],
  BRANCH_RESPONDED: ["رد الفرع — بانتظار الإغلاق", "violet"],
  CLOSED: ["مغلق", "gray"],
};

export const DEV_STATUS: Record<string, [string, Tone]> = {
  DRAFT: ["مسودة", "gray"],
  PENDING_MANAGER: ["بانتظار مدير القسم", "amber"],
  PENDING_TECH: ["بانتظار مدير التقنية", "amber"],
  READY: ["جاهز للتطوير", "green"],
  REJECTED: ["مرفوض", "red"],
};

export const RATING_SOURCE: Record<string, string> = {
  APP: "تطبيق الطلبات",
  GOOGLE_MAPS: "Google Maps",
};
