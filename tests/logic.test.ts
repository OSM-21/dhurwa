// اختبارات وحدة للمنطق الصافي (بدون قاعدة بيانات): npm test
import { test } from "node:test";
import assert from "node:assert/strict";
import { CUSTODY_TRANSITIONS, DEV_TRANSITIONS, availableActions, checkTransition } from "../src/lib/workflows";
import { extractVariables, fillTemplate, templateToHtml } from "../src/lib/templates";
import { matchReview, normalizeAr } from "../src/lib/crm-match";
import { generatePlanMock, refinePlanMock } from "../src/lib/ai-mock";

test("العهد: HR فقط تعتمد الطلب الجديد", () => {
  assert.equal(checkTransition(CUSTODY_TRANSITIONS.approve, "NEW", "HR"), null);
  assert.notEqual(checkTransition(CUSTODY_TRANSITIONS.approve, "NEW", "DEPT_MANAGER"), null);
});

test("العهد: لا يمكن تخطي المراحل (من جديد إلى مُسلّم مباشرة)", () => {
  assert.notEqual(checkTransition(CUSTODY_TRANSITIONS.deliver, "NEW", "HR"), null);
});

test("العهد: الإجراءات المتاحة لـ HR على عهدة معتمدة", () => {
  assert.deepEqual(availableActions(CUSTODY_TRANSITIONS, "HR_APPROVED", "HR").sort(), ["deliver", "reject"]);
  assert.deepEqual(availableActions(CUSTODY_TRANSITIONS, "CLOSED", "HR"), []);
});

test("طلبات التطوير: مدير التقنية (ADMIN) فقط ينقل إلى جاهز للتطوير", () => {
  assert.equal(checkTransition(DEV_TRANSITIONS.techApprove, "PENDING_TECH", "ADMIN"), null);
  assert.notEqual(checkTransition(DEV_TRANSITIONS.techApprove, "PENDING_TECH", "DEPT_MANAGER"), null);
});

test("القوالب: استخراج وتعبئة المتغيرات", () => {
  const body = "الموظف {{اسم_الموظف}} في {{ القسم }} — {{اسم_الموظف}}";
  assert.deepEqual(extractVariables(body), ["اسم_الموظف", "القسم"]);
  assert.equal(fillTemplate(body, { اسم_الموظف: "أحمد", القسم: "التقنية" }), "الموظف أحمد في التقنية — أحمد");
});

test("القوالب: تهريب HTML لمنع حقن الشيفرة", () => {
  assert.ok(!templateToHtml("<script>alert(1)</script>").includes("<script>"));
});

test("مطابقة تقييمات Google: رقم الطلب في النص", () => {
  const m = matchReview({ reviewer: "X", comment: "طلب رقم ORD-30077 سيء", branchId: 3 }, [
    { id: 5, orderNumber: "ORD-30077", customerName: "سلطان", description: "طعم الصوص", branchId: 3 },
    { id: 6, orderNumber: "ORD-1", customerName: "آخر", description: "شيء", branchId: 1 },
  ]);
  assert.equal(m[0].ticketId, 5);
});

test("مطابقة تقييمات Google: الاسم بعد توحيد الهمزات", () => {
  assert.equal(normalizeAr("أمل الحارثي"), normalizeAr("امل الحارثي"));
  const m = matchReview({ reviewer: "امل الحارثي", comment: "ناقص مشروب", branchId: 1 }, [
    { id: 2, orderNumber: "ORD-2", customerName: "أمل الحارثي", description: "نقص مشروب من الطلب", branchId: 1 },
  ]);
  assert.equal(m[0]?.ticketId, 2);
});

test("محاكاة الذكاء الاصطناعي: خطة كاملة وتعديل بالمحادثة", () => {
  const p = generatePlanMock("تقرير العهد", "نحتاج تقرير بالعهد مع تنبيه");
  assert.ok(p.goal && p.steps.length >= 4 && p.screens.includes("شاشة العهد"));
  const r = refinePlanMock(p, "احذف الخطوة 1");
  assert.equal(r.plan.steps.length, p.steps.length - 1);
  assert.equal(refinePlanMock(p, "أضف شاشة الإعدادات").plan.screens.at(-1), "الإعدادات");
});
