<div dir="rtl">

# نشر نسخة عامة (Railway)

المشروع فيه `Dockerfile` جاهز: يثبّت Chromium (لـ PDF العربي)، ويبني المشروع، وعند التشغيل
ينفّذ الهجرات، ويعبّي البيانات التجريبية **أول مرة فقط** (لما تكون قاعدة البيانات فاضية).

## الخطوات
1. ارفع المستودع على GitHub.
2. في [railway.com](https://railway.com): **New Project ← Deploy from GitHub repo** واختر `dhurwa`.
   Railway يكتشف الـ `Dockerfile` تلقائياً.
3. في نفس المشروع: **+ New ← Database ← PostgreSQL**.
4. في خدمة `dhurwa` ← **Variables**، أضف:
   | المتغير | القيمة |
   |---|---|
   | `DATABASE_URL` | `${{Postgres.DATABASE_URL}}` |
   | `SESSION_SECRET` | ناتج الأمر `openssl rand -hex 32` (لا تستخدم قيمة `.env.example`) |
5. **Volume** للمرفقات: كليك يمين على خدمة `dhurwa` ← **Attach Volume**، ومسار التركيب `/app/uploads`.
6. **Settings ← Networking ← Generate Domain**، فيعطيك رابطاً عاماً `https://...up.railway.app`.

## ملاحظات
- **لا تضف `ANTHROPIC_API_KEY` في النسخة العامة:** أي زائر يقدر يستهلك رصيدك. بدونه تعمل طلبات التطوير بالمحاكاة.
- كلمة مرور الحسابات التجريبية معروفة (`Dhurwa@2026`)، فأي زائر يقدر يعدّل البيانات.
  لإعادة البيانات لحالتها الأصلية: أضف المتغير `SEED_ON_START=always`، وانتظر انتهاء النشر، ثم احذفه
  (لو تركته، تنمسح البيانات مع كل نشر).
- PDF: يُولَّد عبر Chromium داخل الحاوية. ولو فشل، تفتح صفحة طباعة بنفس التنسيق.

</div>
