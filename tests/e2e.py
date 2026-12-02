# اختبار شامل للوحدات الخمس عبر الأدوار
import re, sys
from playwright.sync_api import sync_playwright, expect
BASE="http://localhost:3000"
ok=[]; bad=[]
def check(name, cond):
    (ok if cond else bad).append(name); print(("✅ " if cond else "❌ ")+name)

with sync_playwright() as p:
    b = p.chromium.launch(executable_path="/usr/bin/google-chrome")
    def login(email):
        ctx = b.new_context(viewport={"width":1400,"height":900}); pg = ctx.new_page(); pg.set_default_timeout(60000)
        pg.goto(BASE+"/login"); pg.fill("input[name=email]", email); pg.fill("input[name=password]", "Dhurwa@2026")
        pg.click("button[type=submit]"); pg.wait_for_url(BASE+"/"); return pg
    def sel(loc, text):
        v = loc.locator("option", has_text=text).first.get_attribute("value"); loc.select_option(v)
    def msg(pg, want=None):  # آخر رسالة نجاح/خطأ — ينتظر ظهور النص المتوقع
        if want:
            try:
                el = pg.get_by_text(want).first; el.wait_for(timeout=15000)
                return el.inner_text()  # نص الرسالة فور ظهورها (قد تُغلق اللوحة بعدها تلقائياً)
            except Exception: pass
        pg.wait_for_timeout(800)
        return pg.locator(".bg-emerald-50, .bg-red-50, .text-red-600").last.inner_text() if pg.locator(".bg-emerald-50, .bg-red-50, .text-red-600").count() else ""

    # ===== 1) العهد =====
    m = login("it.manager@droua.test")
    m.goto(BASE+"/custody"); m.click("button:has-text('طلب عهدة')"); m.select_option("select[name=employeeId]", index=1)
    m.fill("input[name=type]", "تابلت"); m.fill("textarea[name=description]", "iPad Air للاختبار"); m.fill("input[name=value]", "2500")
    m.click("text=إرسال الطلب"); check("مدير القسم ينشئ عهدة", "تم إنشاء" in msg(m, "تم إنشاء"))
    m.goto(BASE+"/custody"); cid = m.locator("table tbody tr td a").first.inner_text()
    h = login("hr@droua.test"); h.goto(f"{BASE}/custody/{cid}")
    h.click("button:has-text('اعتماد')"); h.wait_for_timeout(1500); h.reload()
    h.click("button:has-text('تسليم وتفعيل')"); h.wait_for_timeout(1500); h.reload()
    check("HR تعتمد وتسلّم العهدة", "مُسلّم" in h.inner_text("main") and h.locator("ol li").count() >= 3)
    # رفض بدون سبب ممنوع / مع سبب
    h.goto(BASE+"/custody?status=NEW"); nid = h.locator("table tbody tr td a").first.inner_text()
    h.goto(f"{BASE}/custody/{nid}"); h.click("button:has-text('رفض')"); h.fill("input[name=note]", "تجاوز الحد المسموح للقسم"); h.click("form button:has-text('رفض')"); h.wait_for_timeout(1500); h.reload()
    check("الرفض مع سبب يظهر في السجل", "تجاوز الحد المسموح" in h.inner_text("main"))
    m.goto(BASE+"/notifications"); check("مدير القسم وصله إشعار تغيير الحالة", "مُسلّم" in m.inner_text("main"))
    mk = login("marketing.manager@droua.test"); r = mk.goto(BASE+"/custody/1")
    check("مدير قسم آخر لا يرى عهدة غير قسمه (404)", r.status == 404)
    r = mk.goto(f"{BASE}/api/files/custody/1"); check("مسار المرفقات يحترم الصلاحية", r.status in (403,404))
    r = mk.goto(f"{BASE}/api/documents/pdf?template=custody-receipt&custodyId=1"); check("نموذج الاستلام لا يُطبع لعهدة خارج النطاق", r.status == 404)

    # ===== 2) الميزانيات =====
    m.goto(BASE+"/budgets/1")
    form = m.locator("main form:has(button:text-is('تسجيل'))")
    sel(form.locator("select[name=itemId]"), "استضافة سحابية")
    form.locator("input[name=amount]").fill("5000"); form.locator("input[name=description]").fill("خادم إضافي"); form.locator("button:text-is('تسجيل')").click()
    check("منع الصرف عند تجاوز البند", "يتجاوز المتبقي" in msg(m, "يتجاوز المتبقي"))
    form.locator("input[name=amount]").fill("300"); form.locator("input[name=description]").fill("نطاق إضافي"); form.locator("button:text-is('تسجيل')").click()
    check("الصرف ضمن المتبقي ينجح", "تم تسجيل" in msg(m, "تم تسجيل"))
    ex = m.locator("form:has(textarea[name=reason])")
    sel(ex.locator("select[name=itemId]"), "استضافة سحابية")
    ex.locator("input[name=amount]").fill("5000"); ex.locator("input[name=description]").fill("خادم إضافي اختبار"); ex.locator("textarea[name=reason]").fill("ضغط غير متوقع على النظام"); ex.locator("button").click()
    check("طلب استثناء (مدير القسم يعتمد تلقائياً)", "تم رفع" in msg(m, "تم رفع"))
    f = login("finance@droua.test"); f.goto(BASE+"/budgets/exceptions")
    card = f.locator("div.rounded-xl:has-text('خادم إضافي اختبار')").first
    # المالية تحاول اعتماد مرحلة ليست لها؟ أولاً تعتمد مرحلتها
    card.locator("button:has-text('اعتماد')").click(); f.wait_for_timeout(1500)
    a = login("admin@droua.test"); a.goto(BASE+"/budgets/exceptions")
    card = a.locator("div.rounded-xl:has-text('خادم إضافي اختبار')").first
    card.locator("button:has-text('اعتماد')").click(); a.wait_for_timeout(1500); a.goto(BASE+"/budgets/1")
    check("الاعتماد النهائي يسجل المصروف تلقائياً", "(استثناء)" in a.inner_text("main"))
    r = h.goto(BASE+"/budgets"); check("HR لا تدخل الميزانيات (404)", r.status == 404)

    # ===== 3) خدمة العملاء =====
    o = login("ops@droua.test"); o.goto(BASE+"/crm"); o.click("button:has-text('تذكرة جديدة')")
    o.fill("input[name=customerName]", "عميل اختبار"); o.fill("input[name=phone]", "0500000001"); sel(o.locator("select[name=branchId]"), "العليا")
    o.fill("input[name=orderNumber]", "ORD-10500"); o.select_option("form:has(textarea[name=description]) select[name=type]", "QUALITY"); o.fill("textarea[name=description]", "اختبار شامل للتذكرة")
    o.click("text=إنشاء التذكرة"); t = msg(o, "تم إنشاء التذكرة"); check("العمليات تنشئ تذكرة", "تم إنشاء" in t)
    tid = re.search(r"#(\d+)", t).group(1); o.goto(f"{BASE}/crm/{tid}")
    check("التقييم السابق بنفس رقم الطلب ارتبط تلقائياً", "ممتاز وسريع" in o.inner_text("main"))
    o.select_option("select[name=type]", "REFUND"); o.fill("input[name=value]", "45"); o.click("form button:has-text('إضافة')"); o.wait_for_timeout(1500)
    o.click("button:has-text('إغلاق التذكرة')"); o.wait_for_timeout(1500); o.reload()
    o.fill("textarea[name=request]", "توضيح سبب مشكلة الجودة"); o.click("text=رفع إجراء تشغيلي للفرع"); o.wait_for_timeout(1500)
    br = login("olaya.branch@droua.test"); br.goto(f"{BASE}/crm/{tid}")
    br.fill("textarea[name=rootCause]", "خطأ في وصفة التحضير"); br.fill("textarea[name=actionTaken]", "تدريب الطاقم على الوصفة"); br.click("text=إرسال الرد للعمليات"); br.wait_for_timeout(1500)
    o.reload(); o.click("button:has-text('إغلاق الإجراء')"); o.wait_for_timeout(1500); o.reload()
    check("دورة الإجراء التشغيلي كاملة (عمليات ← فرع ← عمليات)", "تدريب الطاقم" in o.inner_text("main") and "مغلق" in o.inner_text("main"))
    th = login("tahlia.branch@droua.test"); r = th.goto(f"{BASE}/crm/{tid}"); check("فرع آخر لا يرى التذكرة (404)", r.status == 404)
    o.goto(BASE+"/crm/compensations"); check("التعويضات الشهرية تعرض الإجمالي", "ر.س" in o.inner_text("main"))

    # ===== 4) الأصناف والمستندات =====
    a.goto(BASE+"/items"); a.click("button:has-text('صنف جديد')"); a.fill("input[name=sku]", "MK-399"); a.fill("input[name=unit]", "قطعة"); a.fill("input[name=name]", "لوحة اختبار تسويقية")
    a.fill("input[name=category]", "مطبوعات"); a.fill("input[name=price]", "99"); a.check("label:has-text('التسويق') input"); a.click("text=إضافة"); check("مدير النظام يضيف صنفاً لقسم", "تمت إضافة" in msg(a, "تمت إضافة"))
    mk.goto(BASE+"/items"); t1 = mk.inner_text("main"); m.goto(BASE+"/items"); t2 = m.inner_text("main")
    check("التسويق يرى الصنف وتقنية المعلومات لا تراه", "لوحة اختبار تسويقية" in t1 and "لوحة اختبار تسويقية" not in t2 and "دجاج" not in t1)

    # ===== 5) طلبات التطوير =====
    m.goto(BASE+"/dev-requests"); m.fill("input[name=title]", "تقرير العهد المتأخرة"); m.fill("textarea[name=idea]", "نحتاج تقرير بالعهد التي لم تُرجع بعد انتهاء عقد الموظف مع تنبيه للموارد البشرية")
    m.click("text=حوّلها لخطة"); m.wait_for_url(re.compile(r"/dev-requests/\d+")); did = m.url.split("/")[-1]
    check("الذكاء الاصطناعي يولّد خطة", "الخطوات" in m.inner_text("main") and "شاشة العهد" in m.inner_text("main"))
    m.fill("textarea[name=message]", "احذف الخطوة 2"); m.click("button:text-is('إرسال')"); m.wait_for_timeout(2000); m.reload()
    check("المحادثة تعدّل الخطة", "حذفت الخطوة 2" in m.inner_text("main"))
    m.click("button:has-text('إرسال للاعتماد')"); m.wait_for_timeout(1500); m.reload()
    m.click("button:has-text('اعتماد مدير القسم')"); m.wait_for_timeout(1500)
    a.goto(f"{BASE}/dev-requests/{did}"); a.click("button:has-text('اعتماد مدير التقنية')"); a.wait_for_timeout(1500); a.reload()
    check("اعتمادان ← جاهز للتطوير", "جاهز للتطوير" in a.locator("main span.rounded-full").first.inner_text() or "جاهز للتطوير" in a.inner_text("main"))
    r = mk.goto(f"{BASE}/dev-requests/{did}"); check("قسم آخر لا يرى طلب التطوير (404)", r.status == 404)
    r = o.goto(BASE+"/dev-requests"); check("العمليات لا تدخل طلبات التطوير (404)", r.status == 404)

    # ===== إصلاحات التدقيق =====
    m.goto(BASE+"/budgets/1"); form = m.locator("main form:has(button:text-is('تسجيل'))")
    form.locator("input[name=amount]").fill("10.005"); form.locator("input[name=description]").fill("كسور")
    form.locator("button:text-is('تسجيل')").click()
    # المتصفح نفسه يمنع 3 خانات (step=0.01)، والخادم يرفضها أيضاً لو تجاوزها أحد
    check("رفض مبلغ بأكثر من خانتين عشريتين", form.evaluate("f => !f.checkValidity()") or "خانتين" in msg(m, "خانتين"))
    h.goto(BASE+"/notifications"); n0 = h.locator("a[href^='/notifications/open/'].font-medium").count()
    h.locator("a[href^='/notifications/open/'].font-medium").first.click(); h.wait_for_load_state("networkidle"); h.goto(BASE+"/notifications")
    check("فتح الإشعار يعلّمه مقروءاً", n0 > 0 and h.locator("a[href^='/notifications/open/'].font-medium").count() == n0 - 1)
    o.goto(f"{BASE}/crm/{tid}"); check("لا زر إعادة فتح لتذكرة عليها إجراء تشغيلي", o.locator("button:has-text('إعادة فتح')").count() == 0)
    b.close()
print(f"\n{len(ok)} نجح، {len(bad)} فشل"); 
if bad: print("الفاشل:", bad)
