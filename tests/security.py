# اختبار أمان: مستخدم يعدّل النموذج في المتصفح (DevTools) ليتجاوز صلاحياته — npm run test:security (السيرفر شغّال + npm run db:seed قبله)
import re
from playwright.sync_api import sync_playwright
BASE="http://localhost:3000"; res=[]
def go(pg, url):
    r=pg.goto(BASE+url); pg.wait_for_load_state("networkidle"); pg.wait_for_timeout(700); return r
def rec(name, ok, detail=""): res.append((ok,name,detail)); print(("🛡️ محمي  " if ok else "🚨 ثغرة  ")+name+("  ← "+detail if detail else ""))
with sync_playwright() as p:
    b=p.chromium.launch(executable_path="/usr/bin/google-chrome")
    def login(e):
        pg=b.new_context(viewport={"width":1366,"height":800}).new_page(); pg.set_default_timeout(30000)
        go(pg, "/login"); pg.fill("input[name=email]",e); pg.fill("input[name=password]","Dhurwa@2026"); pg.click("button[type=submit]"); pg.wait_for_url(BASE+"/"); return pg
    def result(pg):
        try: pg.locator("[role=alert], [role=status]").first.wait_for(timeout=8000)
        except Exception: pass
        pg.wait_for_timeout(300)
        loc=pg.locator("[role=alert], [role=status]")
        t=" | ".join(x.strip() for x in loc.all_inner_texts() if x.strip()); return t or "(لا رسالة)"
    def set_hidden(pg, form_sel, name, val):
        pg.evaluate("([f,n,v])=>{const i=document.querySelector(f).querySelector(`[name=\"${n}\"]`); i.value=v;}", [form_sel, name, val])

    # 1) مدير التسويق يطلب عهدة لموظف في تقنية المعلومات (يغيّر قيمة الخيار)
    mk=login("marketing.manager@droua.test"); go(mk, "/custody"); mk.click("button:has-text('طلب عهدة')")
    mk.evaluate("()=>{const s=document.querySelector('select[name=employeeId]'); s.options[1].value='1'; s.value='1';}")
    mk.fill("input[name=type]","لابتوب"); mk.fill("textarea[name=description]","محاولة تجاوز"); mk.fill("input[name=value]","100")
    mk.click("button:has-text('إرسال الطلب')"); t=result(mk); rec("عهدة لموظف خارج القسم", "خارج قسمك" in t, t)

    # 2) مدير التسويق يعتمد استثناء قسم التقنية (يغيّر id من 2 إلى 1)
    go(mk, "/budgets/exceptions"); f="main form:has(input[name=decision][value=approve])"
    set_hidden(mk, f, "id", "1"); mk.locator(f).first.locator("button").click(); t=result(mk)
    rec("اعتماد استثناء قسم آخر", "صلاحية" in t or "بانتظار" in t, t)

    # 3) المالية تعتمد استثناءً ما زال عند مدير القسم (تخطي مرحلة)
    fi=login("finance@droua.test"); go(fi, "/budgets/exceptions")
    set_hidden(fi, f, "id", "2"); fi.locator(f).first.locator("button").click(); t=result(fi)
    rec("تخطي مرحلة مدير القسم في الاستثناء", "بانتظار" in t or "صلاحية" in t, t)

    # 4) مدير التسويق يصرف من ميزانية التقنية (يغيّر itemId)
    go(mk, "/budgets/2"); ef="main form:has(select[name=itemId]):not(:has(textarea))"
    mk.evaluate("(f)=>{const s=document.querySelector(f).querySelector('select[name=itemId]'); s.options[0].value='1'; s.value='1';}", ef)
    mk.locator(ef).locator("input[name=amount]").fill("10"); mk.locator(ef).locator("input[name=description]").fill("تجاوز")
    mk.locator(ef).locator("button").click(); t=result(mk); rec("صرف من ميزانية قسم آخر", "صلاحية" in t, t)

    # 5) مدير التقنية يرسل طلب تطوير قسم التسويق (يغيّر id)
    it=login("it.manager@droua.test"); go(it, "/dev-requests/1"); df="main form:has(input[name=act][value=submit])"
    set_hidden(it, df, "id", "2"); it.locator(df).locator("button").click(); t=result(it)
    rec("إجراء على طلب تطوير قسم آخر", "غير موجود" in t, t)

    # 6) مدير التقنية يعتمد طلبه كمدير تقنية (يغيّر act)
    go(it, "/dev-requests/1"); h=it.locator(df).element_handle(); h.eval_on_selector("[name=act]", "e=>e.value='techApprove'"); h.query_selector("button").click(); t=result(it)
    rec("مدير قسم ينفذ اعتماد مدير التقنية", "صلاحية" in t or "لا يمكن" in t, t)

    # 7) HR تحاول تخطي التسليم: عهدة جديدة → إغلاق مباشرة
    hr=login("hr@droua.test"); go(hr, "/custody/3"); cf="main form:has(input[name=act][value=approve])"
    h=hr.locator(cf).element_handle(); h.eval_on_selector("[name=act]", "e=>e.value='close'"); h.query_selector("button").click(); t=result(hr)
    rec("تخطي مراحل العهدة (جديد → مغلق)", "لا يمكن" in t, t)

    # 8) مدير فرع التحلية يرد على إجراء فرع العليا (يغيّر id في نموذج الرد)
    # ننشئ إجراءً لفرع التحلية أولاً عبر العمليات على التذكرة 4 بعد إغلاقها
    op=login("ops@droua.test"); go(op, "/crm/4"); op.click("button:has-text('إغلاق التذكرة')"); op.wait_for_timeout(2000); op.reload()
    op.fill("textarea[name=request]","اختبار أمان"); op.click("button:has-text('رفع إجراء تشغيلي')"); op.wait_for_timeout(2000)
    th=login("tahlia.branch@droua.test"); go(th, "/crm/4"); rf="main form:has(textarea[name=rootCause])"
    h=th.locator(rf).element_handle(); h.eval_on_selector("[name=id]", "e=>e.value='1'"); th.fill("textarea[name=rootCause]","تجاوز تجاوز"); th.fill("textarea[name=actionTaken]","تجاوز تجاوز")
    h.query_selector("button").click(); t=result(th); rec("مدير فرع يرد على إجراء فرع آخر", "ليس لفرعك" in t or "غير موجود" in t, t)

    # 9) مدير فرع يفتح ملف PDF لعهدة / ومرفقات / وصفحة تذكرة فرع آخر مباشرة بالرابط
    for url,name in [("/api/documents/pdf?template=custody-receipt&custodyId=1","PDF عهدة"),("/api/files/custody/1","مرفق عهدة"),("/crm/1","تذكرة فرع العليا"),("/budgets/1","ميزانية"),("/dev-requests/1","طلب تطوير")]:
        r=go(th, url); rec(f"مدير فرع يفتح {name} بالرابط", r.status in (401,403,404), f"HTTP {r.status}")

    # 10) بدون تسجيل دخول
    anon=b.new_page(); 
    for url in ["/custody","/api/documents/pdf?template=custody-receipt&custodyId=1","/api/files/custody/1"]:
        r=go(anon, url); rec(f"زائر غير مسجل يفتح {url}", r.status in (401,403) or "/login" in anon.url, f"HTTP {r.status} → {anon.url.replace(BASE,'')}")

    # 11) كوكي جلسة مزوّرة
    ctx=b.new_context(); ctx.add_cookies([{"name":"dhurwa_session","value":"eyJhbGciOiJIUzI1NiJ9.eyJ1aWQiOjF9.fake","url":BASE}]); pg=ctx.new_page()
    go(pg, "/budgets"); rec("جلسة مزوّرة (توقيع خاطئ)", "/login" in pg.url, pg.url.replace(BASE,''))

    # 12) حقن نص برمجي في وصف تذكرة ثم عرضه
    go(op, "/crm"); op.click("button:has-text('تذكرة جديدة')")
    op.fill("input[name=customerName]","<img src=x onerror=alert(1)>"); op.fill("input[name=phone]","0509999999")
    v=op.locator("select[name=branchId] option").nth(1).get_attribute("value"); op.select_option("select[name=branchId]", v)
    op.fill("input[name=orderNumber]","ORD-99999"); op.select_option("form:has(textarea[name=description]) select[name=type]","OTHER"); op.fill("textarea[name=description]","<script>alert('xss')</script>")
    dialogs=[]; op.on("dialog", lambda d: (dialogs.append(1), d.dismiss()))
    op.click("button:has-text('إنشاء التذكرة')"); op.wait_for_timeout(2500); go(op, "/crm?q=ORD-99999"); op.wait_for_timeout(1500)
    rec("حقن HTML/JS في بيانات التذكرة", not dialogs, "لم يُنفّذ أي سكربت" if not dialogs else "نُفّذ!")

    # 13) المالية ترفض استثناءً بدون سبب بتغيير قيمة القرار إلى قيمة غير معروفة
    go(fi, "/budgets/exceptions"); xf="main form:has(input[name=decision][value=approve])"
    if fi.locator(xf).count():
        h=fi.locator(xf).first.element_handle(); exid=h.eval_on_selector("[name=id]","e=>e.value")
        h.eval_on_selector("[name=decision]","e=>e.value='xyz'"); h.query_selector("button").click(); t=result(fi)
        go(fi, "/budgets/exceptions"); still=fi.locator(f"{xf}:has(input[name=id][value='{exid}'])").count()>0
        rec("رفض استثناء بدون سبب (قرار مزوّر)", still, f"{t} — الطلب #{exid} {'ما زال بانتظار الاعتماد' if still else 'تغيّرت حالته!'}")
    else: rec("رفض استثناء بدون سبب (قرار مزوّر)", False, "لم يُعثر على استثناء بانتظار المالية")
    b.close()
print(f"\n{sum(1 for r in res if r[0])}/{len(res)} محمي")
