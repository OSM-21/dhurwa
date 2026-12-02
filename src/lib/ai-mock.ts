// محاكاة الذكاء الاصطناعي عند عدم توفر مفتاح API.
// ليست عشوائية: تستخرج من النص كلمات مفتاحية وتبني خطة منطقية، وتفهم أوامر تعديل بسيطة.
import type { DevPlan } from "@/db/schema";

const SCREEN_HINTS: [RegExp, string][] = [
  [/عهد|جهاز|تسلسلي/, "شاشة العهد"],
  [/ميزاني|مصروف|بند|تكلف|تكاليف/, "شاشة الميزانيات"],
  [/عميل|شكو|تذكر|تعويض|تقييم/, "شاشة خدمة العملاء"],
  [/صنف|أصناف|كتالوج|مخزون/, "كتالوج الأصناف"],
  [/مستند|نموذج|قالب|طباع|PDF/i, "شاشة المستندات"],
  [/تقرير|مؤشر|لوحة|إحصائ/, "لوحة المؤشرات / التقارير"],
  [/تنبيه|إشعار|تذكير/, "مركز الإشعارات"],
  [/حمل|إعلان|تسويق/, "شاشة التسويق"],
  [/اشتراك/, "شاشة الاشتراكات"],
  [/موظف|توظيف/, "شاشة الموظفين"],
];

const STEP_HINTS: [RegExp, string][] = [
  [/تنبيه|إشعار|تذكير/, "إضافة مهمة مجدولة يومية تفحص الشرط وترسل إشعاراً داخل المنصة والبريد"],
  [/تقرير|مؤشر/, "بناء استعلام تجميعي في الخادم وعرض النتائج في جدول ورسم بياني"],
  [/Excel|تصدير|اكسل/i, "إضافة زر تصدير إلى Excel (xlsx) يحترم الفلاتر الحالية"],
  [/بحث/, "إضافة حقل بحث مع فهرس (index) في قاعدة البيانات على الحقل المطلوب"],
  [/جوال|موبايل/, "التأكد من أن الشاشة متجاوبة وتعمل على شاشات الجوال"],
  [/صلاحي|دور|أدوار/, "تحديث جدول الصلاحيات (RBAC) في الخادم للأدوار المعنية"],
  [/اعتماد|موافقة/, "إضافة مرحلة اعتماد مع سجل حركات (من اعتمد ومتى)"],
  [/ربط|تكامل|API/i, "بناء تكامل مع النظام الخارجي عبر API مع معالجة الأخطاء وإعادة المحاولة"],
];

export function generatePlanMock(title: string, idea: string): DevPlan {
  const text = `${title} ${idea}`;
  const screens = SCREEN_HINTS.filter(([re]) => re.test(text)).map(([, s]) => s);
  const specific = STEP_HINTS.filter(([re]) => re.test(text)).map(([, s]) => s);
  const steps = [
    "تحليل المتطلب مع مقدم الطلب وتحديد معايير القبول",
    "تحديث مخطط قاعدة البيانات (الجداول/الحقول الجديدة) مع migration",
    ...specific,
    "بناء منطق الخادم (Server Actions) مع فحص الصلاحيات",
    "بناء الواجهة بالعربية واتجاه RTL",
    "اختبار السيناريوهات الرئيسية وحالات الخطأ ثم النشر",
  ];
  return {
    goal: `${title}: ${idea.replace(/^نحتاج\s*/, "").replace(/\.$/, "")} — بهدف تقليل العمل اليدوي وتحسين المتابعة.`,
    steps,
    screens: screens.length ? screens : ["شاشة جديدة خاصة بالميزة"],
  };
}

/** تعديل الخطة بأوامر بسيطة: أضف خطوة/شاشة، احذف الخطوة N، غيّر الهدف إلى ... */
export function refinePlanMock(plan: DevPlan, message: string): { plan: DevPlan; reply: string } {
  const p: DevPlan = { goal: plan.goal, steps: [...plan.steps], screens: [...plan.screens] };
  const m = message.trim();
  let match: RegExpMatchArray | null;

  if ((match = m.match(/(?:احذف|حذف|شيل)\s*(?:ال)?خطوة\s*(?:رقم\s*)?(\d+)/))) {
    const i = Number(match[1]) - 1;
    if (i < 0 || i >= p.steps.length) return { plan, reply: `لا توجد خطوة رقم ${i + 1}. عدد الخطوات ${p.steps.length}.` };
    const [removed] = p.steps.splice(i, 1);
    return { plan: p, reply: `حذفت الخطوة ${i + 1}: «${removed}».` };
  }
  if ((match = m.match(/(?:احذف|حذف|شيل)\s*(?:ال)?شاشة\s*(.+)/))) {
    const q = match[1].trim();
    const before = p.screens.length;
    p.screens = p.screens.filter((s) => !s.includes(q));
    return { plan: p, reply: before === p.screens.length ? `لم أجد شاشة تحتوي «${q}».` : `حذفت الشاشة «${q}».` };
  }
  if ((match = m.match(/(?:غير|غيّر|عدل|عدّل)\s*(?:ال)?هدف\s*(?:إلى|الى|ل)?\s*[:：]?\s*(.+)/))) {
    p.goal = match[1].trim();
    return { plan: p, reply: "حدّثت الهدف." };
  }
  if ((match = m.match(/(?:أضف|اضف|ضيف|زد)\s*(?:ال)?شاشة\s*[:：]?\s*(.+)/))) {
    p.screens.push(match[1].trim());
    return { plan: p, reply: `أضفت الشاشة «${match[1].trim()}».` };
  }
  if ((match = m.match(/(?:أضف|اضف|ضيف|زد)\s*(?:ال)?خطوة\s*[:：]?\s*(.+)/))) {
    // تُضاف قبل خطوة الاختبار الأخيرة
    p.steps.splice(Math.max(p.steps.length - 1, 0), 0, match[1].trim());
    return { plan: p, reply: `أضفت خطوة «${match[1].trim()}» قبل خطوة الاختبار.` };
  }
  // أي طلب آخر: يُفهم كمتطلب إضافي
  const extra = STEP_HINTS.filter(([re]) => re.test(m)).map(([, s]) => s);
  const added = extra.length ? extra : [`تنفيذ الملاحظة: ${m}`];
  p.steps.splice(Math.max(p.steps.length - 1, 0), 0, ...added);
  const scr = SCREEN_HINTS.filter(([re]) => re.test(m)).map(([, s]) => s).filter((s) => !p.screens.includes(s));
  p.screens.push(...scr);
  return {
    plan: p,
    reply: `أضفت ${added.length} خطوة${scr.length ? ` و${scr.length} شاشة` : ""} بناءً على ملاحظتك. (وضع المحاكاة: يمكنك أيضاً كتابة «احذف الخطوة 2» أو «أضف شاشة ...» أو «غيّر الهدف إلى ...»)`,
  };
}
