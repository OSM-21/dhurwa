// بيانات تجريبية: حساب لكل دور + بيانات كافية لتجربة كل الوحدات
// التشغيل: npm run db:seed  (يمسح البيانات ويعيد إنشاءها)
import bcrypt from "bcryptjs";
import { sql } from "drizzle-orm";
import { db, schema as s } from "./index";
import { generatePlanMock } from "../lib/ai-mock";

const DEMO_PASSWORD = "Dhurwa@2026"; // كلمة مرور تجريبية فقط — ليست سرية
const YEAR = new Date().getFullYear();
// أوقات متفاوتة داخل اليوم حتى تبدو البيانات واقعية (بين 8 صباحاً و10 مساءً)
const daysAgo = (d: number) => {
  const t = new Date(Date.now() - d * 86400000);
  t.setHours(8 + ((d * 7 + 3) % 14), (d * 17) % 60, 0, 0);
  return t > new Date() ? new Date(Date.now() - 3600000) : t;
};

async function main() {
  console.log("🧹 مسح البيانات القديمة...");
  await db.execute(sql`TRUNCATE
    notifications, custody_events, custodies, employees, exception_events, expenses, budget_exceptions,
    budget_items, budgets, budget_plans, operational_actions, compensations, ratings, tickets, customers,
    item_departments, items, document_templates, dev_request_events, dev_request_messages, dev_requests,
    users, branches, departments RESTART IDENTITY CASCADE`);

  // ---------- الأقسام والفروع ----------
  const deptNames = ["تقنية المعلومات", "الموارد البشرية", "المالية", "العمليات", "التسويق", "المشتريات", "الفروع"];
  const depts = await db.insert(s.departments).values(deptNames.map((name) => ({ name }))).returning();
  const D = Object.fromEntries(depts.map((d) => [d.name, d.id])) as Record<string, number>;

  const brs = await db
    .insert(s.branches)
    .values([
      { name: "فرع العليا", city: "الرياض" },
      { name: "فرع التحلية", city: "جدة" },
      { name: "فرع الكورنيش", city: "الخبر" },
    ])
    .returning();
  const [olaya, tahlia, corniche] = brs;

  // ---------- المستخدمون (حساب لكل دور) ----------
  const hash = await bcrypt.hash(DEMO_PASSWORD, 10);
  const userRows = await db
    .insert(s.users)
    .values([
      { name: "عبدالله المدير", email: "admin@droua.test", role: "ADMIN", departmentId: D["تقنية المعلومات"], passwordHash: hash },
      { name: "سارة القحطاني", email: "it.manager@droua.test", role: "DEPT_MANAGER", departmentId: D["تقنية المعلومات"], passwordHash: hash },
      { name: "فهد العتيبي", email: "marketing.manager@droua.test", role: "DEPT_MANAGER", departmentId: D["التسويق"], passwordHash: hash },
      { name: "نورة الشهري", email: "hr@droua.test", role: "HR", departmentId: D["الموارد البشرية"], passwordHash: hash },
      { name: "خالد الزهراني", email: "finance@droua.test", role: "FINANCE", departmentId: D["المالية"], passwordHash: hash },
      { name: "ريم الدوسري", email: "ops@droua.test", role: "OPERATIONS", departmentId: D["العمليات"], passwordHash: hash },
      { name: "ماجد الحربي", email: "olaya.branch@droua.test", role: "BRANCH_MANAGER", departmentId: D["الفروع"], branchId: olaya.id, passwordHash: hash },
      { name: "هند الغامدي", email: "tahlia.branch@droua.test", role: "BRANCH_MANAGER", departmentId: D["الفروع"], branchId: tahlia.id, passwordHash: hash },
    ])
    .returning();
  const U = Object.fromEntries(userRows.map((u) => [u.email.split("@")[0], u.id])) as Record<string, number>;

  // ---------- 1) العهد ----------
  const emps = await db
    .insert(s.employees)
    .values([
      { name: "أحمد السبيعي", jobTitle: "مطور برمجيات", departmentId: D["تقنية المعلومات"] },
      { name: "لمى العنزي", jobTitle: "محللة أنظمة", departmentId: D["تقنية المعلومات"] },
      { name: "يوسف المطيري", jobTitle: "مهندس شبكات", departmentId: D["تقنية المعلومات"] },
      { name: "منى الرشيدي", jobTitle: "أخصائية تسويق رقمي", departmentId: D["التسويق"] },
      { name: "تركي البقمي", jobTitle: "مصمم جرافيك", departmentId: D["التسويق"] },
      { name: "جود الأحمدي", jobTitle: "منسقة فعاليات", departmentId: D["التسويق"] },
    ])
    .returning();

  type CS = (typeof s.custodyStatusEnum.enumValues)[number];
  const path: CS[] = ["NEW", "HR_APPROVED", "DELIVERED", "RETURNED", "CLOSED"];
  const custodySeed: { e: number; type: string; desc: string; value: number; final: CS; reason?: string; by: string }[] = [
    { e: 0, type: "لابتوب", desc: "Dell Latitude 7440 رقم تسلسلي DL-88213", value: 6200, final: "DELIVERED", by: "it.manager" },
    { e: 1, type: "جوال", desc: "iPhone 15 للعمل مع شريحة بيانات", value: 3900, final: "HR_APPROVED", by: "it.manager" },
    { e: 2, type: "أدوات", desc: "حقيبة أدوات شبكات وجهاز فحص كابلات", value: 1450, final: "NEW", by: "it.manager" },
    { e: 0, type: "شاشة", desc: "شاشة إضافية 27 بوصة", value: 1100, final: "CLOSED", by: "it.manager" },
    { e: 3, type: "لابتوب", desc: "MacBook Air M3 لأعمال التصميم", value: 5600, final: "DELIVERED", by: "marketing.manager" },
    { e: 4, type: "كاميرا", desc: "كاميرا Canon R50 مع عدسة", value: 4300, final: "RETURNED", by: "marketing.manager" },
    { e: 5, type: "سيارة", desc: "سيارة شركة لتنسيق الفعاليات", value: 85000, final: "REJECTED", reason: "لا توجد سيارة متاحة حالياً، يُعاد الطلب بعد الربع القادم", by: "marketing.manager" },
    { e: 5, type: "بطاقة وقود", desc: "بطاقة وقود شهرية", value: 800, final: "NEW", by: "marketing.manager" },
  ];
  for (const [i, c] of custodySeed.entries()) {
    const emp = emps[c.e];
    const [row] = await db
      .insert(s.custodies)
      .values({
        employeeId: emp.id, departmentId: emp.departmentId, type: c.type, description: c.desc, value: c.value,
        status: c.final, rejectReason: c.reason, requestedById: U[c.by], createdAt: daysAgo(30 - i * 3),
      })
      .returning();
    const events: (typeof s.custodyEvents.$inferInsert)[] = [
      { custodyId: row.id, fromStatus: null, toStatus: "NEW", actorId: U[c.by], note: "إنشاء الطلب", createdAt: daysAgo(30 - i * 3) },
    ];
    if (c.final === "REJECTED") {
      events.push({ custodyId: row.id, fromStatus: "NEW", toStatus: "REJECTED", actorId: U.hr, note: c.reason, createdAt: daysAgo(28 - i * 3) });
    } else {
      const upto = path.indexOf(c.final);
      for (let k = 1; k <= upto; k++)
        events.push({ custodyId: row.id, fromStatus: path[k - 1], toStatus: path[k], actorId: U.hr, createdAt: daysAgo(29 - i * 3 - k) });
    }
    await db.insert(s.custodyEvents).values(events);
  }

  // ---------- 2) الميزانيات ----------
  const budgetSeed: Record<string, [string, number, number[]][]> = {
    "تقنية المعلومات": [["أجهزة ومعدات", 120000, [42000, 31500, 18000]], ["اشتراكات برمجية", 60000, [24000, 12500]], ["تدريب", 25000, [9000]], ["استضافة سحابية", 48000, [47200]]],
    "التسويق": [["حملات إعلانية", 200000, [65000, 48000, 30000]], ["فعاليات", 80000, [52000]], ["مطبوعات", 15000, [14100]]],
    "الموارد البشرية": [["توظيف", 50000, [12000]], ["أنشطة الموظفين", 30000, [8000, 6500]]],
    "العمليات": [["صيانة الفروع", 150000, [61000, 22000]], ["تعويضات العملاء", 40000, [9800]]],
  };
  const itemIds: Record<string, number> = {};
  for (const [dept, its] of Object.entries(budgetSeed)) {
    const [b] = await db.insert(s.budgets).values({ departmentId: D[dept], year: YEAR }).returning();
    for (const [name, amount, exps] of its) {
      const [it] = await db.insert(s.budgetItems).values({ budgetId: b.id, name, approvedAmount: amount }).returning();
      itemIds[`${dept}/${name}`] = it.id;
      if (exps.length)
        await db.insert(s.expenses).values(
          exps.map((a, k) => ({
            itemId: it.id, amount: a, description: `دفعة ${k + 1} — ${name}`,
            createdById: dept === "المالية" ? U.finance : U.finance, spentAt: daysAgo(90 - k * 25),
          })),
        );
    }
  }
  // ميزانية السنة الماضية مقفلة
  const [old] = await db.insert(s.budgets).values({ departmentId: D["تقنية المعلومات"], year: YEAR - 1, status: "CLOSED", closedAt: daysAgo(330) }).returning();
  const [oldItem] = await db.insert(s.budgetItems).values({ budgetId: old.id, name: "أجهزة ومعدات", approvedAmount: 100000 }).returning();
  await db.insert(s.expenses).values({ itemId: oldItem.id, amount: 97400, description: "إجمالي مشتريات السنة", createdById: U.finance, spentAt: daysAgo(400) });

  // استثناءات في مراحل مختلفة
  const [ex1] = await db.insert(s.budgetExceptions).values({
    itemId: itemIds["تقنية المعلومات/استضافة سحابية"], amount: 6500, description: "توسعة خوادم موسم رمضان",
    reason: "زيادة الطلبات المتوقعة 40% في الموسم", status: "PENDING_FINANCE", requestedById: U["it.manager"], createdAt: daysAgo(3),
  }).returning();
  await db.insert(s.exceptionEvents).values({ exceptionId: ex1.id, fromStatus: "PENDING_MANAGER", toStatus: "PENDING_FINANCE", actorId: U["it.manager"], note: "اعتماد تلقائي — مقدم الطلب هو مدير القسم", createdAt: daysAgo(3) });
  await db.insert(s.budgetExceptions).values({
    itemId: itemIds["التسويق/مطبوعات"], amount: 3200, description: "مطبوعات افتتاح فرع جديد",
    reason: "افتتاح غير مخطط له في الميزانية", status: "PENDING_MANAGER", requestedById: U.finance, createdAt: daysAgo(1),
  });

  // طلب ميزانية السنة القادمة
  await db.insert(s.budgetPlans).values({
    departmentId: D["التسويق"], year: YEAR + 1, submittedById: U["marketing.manager"],
    items: [
      { name: "حملات إعلانية", amount: 240000, justification: "التوسع في المنطقة الشرقية" },
      { name: "فعاليات", amount: 90000, justification: "4 فعاليات موسمية" },
      { name: "مطبوعات", amount: 20000, justification: "افتتاح فرعين" },
    ],
  });

  // ---------- 3) خدمة العملاء ----------
  const custs = await db.insert(s.customers).values([
    { name: "محمد العمري", phone: "0551234567" },
    { name: "أمل الحارثي", phone: "0559876543" },
    { name: "سلطان القرني", phone: "0503344556" },
    { name: "دانة الفيفي", phone: "0567788990" },
    { name: "عمر باوزير", phone: "0541122334" },
    { name: "غادة السالم", phone: "0532211445" },
  ]).returning();

  type TT = (typeof s.ticketTypeEnum.enumValues)[number];
  type TS = (typeof s.ticketStatusEnum.enumValues)[number];
  const ticketSeed: [number, number, string, TT, TS, string, number][] = [
    [0, olaya.id, "ORD-10421", "DELAY", "CLOSED", "تأخر الطلب أكثر من ساعة ووصل بارد", 12],
    [1, olaya.id, "ORD-10455", "MISSING_ITEM", "CLOSED", "نقص مشروب من الطلب", 9],
    [2, tahlia.id, "ORD-20118", "QUALITY", "CLOSED", "الوجبة غير مطبوخة جيداً", 20],
    [3, tahlia.id, "ORD-20140", "STAFF", "IN_PROGRESS", "تعامل غير لائق من الكاشير", 2],
    [4, corniche.id, "ORD-30077", "QUALITY", "OPEN", "طعم الصوص متغير", 1],
    [5, olaya.id, "ORD-10490", "DELAY", "OPEN", "الطلب لم يصل بعد ساعة ونصف", 0],
    [0, corniche.id, "ORD-30012", "MISSING_ITEM", "CLOSED", "نقص صنف حلى", 40],
  ];
  const tks = [];
  for (const [c, b, ord, type, status, desc, ago] of ticketSeed) {
    const [t] = await db.insert(s.tickets).values({
      customerId: custs[c].id, branchId: b, orderNumber: ord, type, status, description: desc,
      createdById: U.ops, createdAt: daysAgo(ago), closedAt: status === "CLOSED" ? daysAgo(Math.max(ago - 1, 0)) : null,
    }).returning();
    tks.push(t);
  }
  await db.insert(s.compensations).values([
    { ticketId: tks[0].id, type: "REFUND", value: 85, createdAt: daysAgo(11) },
    { ticketId: tks[1].id, type: "FREE_ITEM", value: 18, createdAt: daysAgo(8) },
    { ticketId: tks[2].id, type: "REFUND", value: 120, createdAt: daysAgo(19) },
    { ticketId: tks[2].id, type: "COUPON", value: 50, createdAt: daysAgo(19) },
    { ticketId: tks[3].id, type: "COUPON", value: 30, createdAt: daysAgo(1) },
    { ticketId: tks[6].id, type: "FREE_ITEM", value: 22, createdAt: daysAgo(39) },
  ]);
  await db.insert(s.ratings).values([
    { orderNumber: "ORD-10421", branchId: olaya.id, score: 2, comment: "التوصيل متأخر جداً", ticketId: tks[0].id, createdAt: daysAgo(12) },
    { orderNumber: "ORD-20118", branchId: tahlia.id, score: 1, comment: "أسوأ تجربة", ticketId: tks[2].id, createdAt: daysAgo(20) },
    { orderNumber: "ORD-20140", branchId: tahlia.id, score: 2, comment: "الموظف ما كان متعاون", ticketId: tks[3].id, createdAt: daysAgo(2) },
    { orderNumber: "ORD-10500", branchId: olaya.id, score: 5, comment: "ممتاز وسريع", createdAt: daysAgo(4) },
    { orderNumber: "ORD-30101", branchId: corniche.id, score: 4, comment: "طيب بس الانتظار طويل شوي", createdAt: daysAgo(6) },
    { orderNumber: "ORD-20199", branchId: tahlia.id, score: 5, comment: "الطعم رائع", createdAt: daysAgo(3) },
    { orderNumber: null, branchId: olaya.id, score: 2, source: "GOOGLE_MAPS", reviewer: "أمل الحارثي", comment: "طلبي ناقص مشروب وما أحد رد علي", createdAt: daysAgo(8) },
    { orderNumber: null, branchId: corniche.id, score: 3, source: "GOOGLE_MAPS", reviewer: "Sultan Q", comment: "الصوص طعمه متغير هالمرة، طلب رقم ORD-30077", createdAt: daysAgo(1) },
    { orderNumber: null, branchId: tahlia.id, score: 5, source: "GOOGLE_MAPS", reviewer: "ليان", comment: "مكان جميل وخدمة سريعة", createdAt: daysAgo(5) },
  ]);
  // إجراءات تشغيلية في مراحل مختلفة
  await db.insert(s.operationalActions).values([
    { ticketId: tks[0].id, branchId: olaya.id, request: "توضيح سبب تأخر التوصيل وخطة منع تكراره", raisedById: U.ops, createdAt: daysAgo(10) },
    {
      ticketId: tks[2].id, branchId: tahlia.id, status: "BRANCH_RESPONDED", request: "مراجعة جودة الطبخ في الوردية المسائية",
      rootCause: "عطل في حرارة الفرن رقم 2 خلال الوردية", actionTaken: "تمت صيانة الفرن وإضافة فحص حرارة كل ساعتين",
      raisedById: U.ops, respondedById: U["tahlia.branch"], createdAt: daysAgo(18), respondedAt: daysAgo(16),
    },
    {
      ticketId: tks[6].id, branchId: corniche.id, status: "CLOSED", request: "مراجعة تجهيز الطلبات",
      rootCause: "عدم مراجعة قائمة التجهيز", actionTaken: "اعتماد قائمة تحقق قبل التسليم",
      raisedById: U.ops, respondedById: U.admin, createdAt: daysAgo(38), respondedAt: daysAgo(36), closedAt: daysAgo(35),
    },
  ]);

  // ---------- 4) الأصناف والمستندات ----------
  const itemSeed: [string, string, string, string, number, string[]][] = [
    ["IT-001", "لابتوب Dell Latitude 7440", "أجهزة", "جهاز", 6200, ["تقنية المعلومات", "الموارد البشرية"]],
    ["IT-002", "شاشة 27 بوصة", "أجهزة", "جهاز", 1100, ["تقنية المعلومات"]],
    ["IT-003", "ترخيص Microsoft 365", "برمجيات", "ترخيص/سنة", 480, ["تقنية المعلومات", "المالية", "الموارد البشرية", "التسويق"]],
    ["FD-101", "دجاج طازج", "مواد غذائية", "كجم", 21, ["العمليات", "المشتريات", "الفروع"]],
    ["FD-102", "خبز برجر", "مواد غذائية", "حبة", 1.2, ["العمليات", "المشتريات", "الفروع"]],
    ["FD-103", "صوص خاص", "مواد غذائية", "لتر", 34, ["العمليات", "الفروع"]],
    ["PK-201", "علب تغليف كرتون", "تغليف", "كرتون (100)", 95, ["العمليات", "المشتريات", "الفروع"]],
    ["MK-301", "رول أب إعلاني", "مطبوعات", "قطعة", 220, ["التسويق"]],
    ["MK-302", "بروشورات A5", "مطبوعات", "1000 نسخة", 450, ["التسويق", "المشتريات"]],
    ["OF-401", "ورق طباعة A4", "قرطاسية", "كرتون", 110, ["تقنية المعلومات", "الموارد البشرية", "المالية", "العمليات", "التسويق", "المشتريات"]],
    ["FN-501", "دفتر شيكات", "مالية", "دفتر", 60, ["المالية"]],
  ];
  for (const [sku, name, category, unit, price, ds] of itemSeed) {
    const [it] = await db.insert(s.items).values({ sku, name, category, unit, price }).returning();
    await db.insert(s.itemDepartments).values(ds.map((d) => ({ itemId: it.id, departmentId: D[d] })));
  }

  await db.insert(s.documentTemplates).values([
    {
      name: "نموذج استلام عهدة", slug: "custody-receipt",
      body: `# نموذج استلام عهدة
| رقم النموذج | تاريخ الاستلام |
| {{رقم_العهدة}} | {{التاريخ}} |
---
أقر أنا الموظف/ة {{اسم_الموظف}} ({{المسمى_الوظيفي}}) في قسم {{القسم}} بأنني استلمت العهدة الموضحة أدناه بحالة سليمة، وأتعهد بالمحافظة عليها واستخدامها لأغراض العمل فقط، وإعادتها عند طلبها أو عند انتهاء علاقتي بالشركة.

| البيان | التفاصيل |
| نوع العهدة | {{نوع_العهدة}} |
| الوصف | {{الوصف}} |
| القيمة التقديرية | {{القيمة}} ريال |

وفي حال فقدانها أو تلفها بسبب الإهمال أتحمل قيمتها وفق سياسة الشركة.

[توقيعات: الموظف المستلم، الموارد البشرية، مدير القسم]`,
    },
    {
      name: "تعريف بالراتب", slug: "salary-certificate",
      body: `# شهادة تعريف
التاريخ: {{التاريخ}}
---
تشهد شركة ذروة الصعود بأن السيد/ة {{اسم_الموظف}} يعمل لديها بوظيفة {{المسمى_الوظيفي}} منذ تاريخ {{تاريخ_الالتحاق}}، ويتقاضى راتباً شهرياً إجمالياً قدره {{الراتب}} ريال سعودي.

وقد أُعطيت له هذه الشهادة بناءً على طلبه لتقديمها إلى {{الجهة}} دون أدنى مسؤولية على الشركة.

[توقيعات: مدير الموارد البشرية]`,
    },
    {
      name: "إنذار كتابي", slug: "warning-letter",
      body: `# إنذار كتابي
| رقم الإنذار | التاريخ |
| {{الرقم}} | {{التاريخ}} |
---
الموظف/ة: {{اسم_الموظف}}
القسم: {{القسم}}

## المخالفة
{{وصف_المخالفة}}

نأمل الالتزام بأنظمة العمل وعدم تكرار المخالفة، وفي حال التكرار سيتم اتخاذ الإجراء النظامي وفق لائحة تنظيم العمل.

[توقيعات: الموظف (بالعلم)، مدير القسم، الموارد البشرية]`,
    },
  ]);

  // ---------- 5) طلبات التطوير ----------
  const devSeed: { title: string; idea: string; status: (typeof s.devStatusEnum.enumValues)[number]; by: string; dept: string }[] = [
    { title: "تنبيه انتهاء الاشتراكات البرمجية", idea: "نحتاج تنبيه قبل انتهاء أي اشتراك برمجي بشهر مع تقرير شهري بالتكاليف", status: "DRAFT", by: "it.manager", dept: "تقنية المعلومات" },
    { title: "تقرير أداء الحملات", idea: "شاشة تقرير تعرض أداء كل حملة إعلانية مقابل المصروف من الميزانية مع تصدير Excel", status: "PENDING_TECH", by: "marketing.manager", dept: "التسويق" },
    { title: "بحث سريع في العهد", idea: "بحث في العهد برقم الجهاز التسلسلي من الجوال", status: "READY", by: "it.manager", dept: "تقنية المعلومات" },
  ];
  for (const d of devSeed) {
    const plan = generatePlanMock(d.title, d.idea);
    const [r] = await db.insert(s.devRequests).values({
      title: d.title, idea: d.idea, plan, aiSource: "mock", status: d.status, departmentId: D[d.dept], createdById: U[d.by], createdAt: daysAgo(5),
    }).returning();
    await db.insert(s.devRequestMessages).values([
      { requestId: r.id, role: "user", content: d.idea },
      { requestId: r.id, role: "assistant", content: "حوّلت فكرتك إلى خطة مبدئية (الهدف، الخطوات، الشاشات المتأثرة). يمكنك طلب أي تعديل قبل إرسالها للاعتماد." },
    ]);
    const chain: [string, string, string][] = [];
    if (d.status !== "DRAFT") chain.push(["DRAFT", "PENDING_MANAGER", d.by]);
    if (d.status === "PENDING_TECH" || d.status === "READY") chain.push(["PENDING_MANAGER", "PENDING_TECH", d.by]);
    if (d.status === "READY") chain.push(["PENDING_TECH", "READY", "admin"]);
    if (chain.length)
      await db.insert(s.devRequestEvents).values(
        chain.map(([f, t, a]) => ({ requestId: r.id, fromStatus: f as never, toStatus: t as never, actorId: U[a] })),
      );
  }

  // إشعارات أولية
  await db.insert(s.notifications).values([
    { userId: U.hr, title: "طلب عهدة جديد: حقيبة أدوات شبكات", link: "/custody" },
    { userId: U.finance, title: "استثناء ميزانية بانتظار اعتمادك: توسعة خوادم", link: "/budgets/exceptions" },
    { userId: U["olaya.branch"], title: "إجراء تشغيلي جديد على الطلب ORD-10421", link: "/crm/actions" },
    { userId: U["marketing.manager"], title: "استثناء ميزانية بانتظار اعتمادك: مطبوعات افتتاح فرع", link: "/budgets/exceptions" },
  ]);

  console.log("✅ تم إنشاء البيانات التجريبية. كلمة المرور لكل الحسابات:", DEMO_PASSWORD);
  console.table(userRows.map((u) => ({ email: u.email, role: u.role })));
}

main()
  .then(() => process.exit(0))
  .catch((e) => {
    console.error(e);
    process.exit(1);
  });
