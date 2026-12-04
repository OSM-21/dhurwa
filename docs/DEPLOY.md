<div dir="rtl">

# نشر نسخة عامة

النسخة المنشورة تعمل على **Vercel** (الموقع) و**Neon** (قاعدة بيانات PostgreSQL)، وكلاهما على الخطة المجانية. الربط بينهما بمتغير بيئة واحد هو `DATABASE_URL`، فالكود نفسه يعمل محلياً وفي الإنتاج بدون تعديل.

## 1. قاعدة البيانات على Neon

1. أنشئ حساباً في [neon.com](https://neon.com) (يمكن الدخول بحساب GitHub)، ثم مشروعاً باسم `dhurwa`.
2. **المنطقة:** نفس منطقة Vercel (الافتراضية شرق أمريكا: `AWS US East 1`)، لأن كل صفحة تنفّذ عدة استعلامات.
3. من **Connect** خذ رابطين:
   - **بدون** Connection pooling: لتجهيز القاعدة من الطرفية.
   - **مع** Connection pooling (فيه `-pooler`): لـ Vercel.
4. احذف `&channel_binding=require` من آخر الرابطين إن وُجد.

## 2. تجهيز القاعدة (مرة واحدة، من جهازك)

<div dir="ltr">

```bash
npm install
DATABASE_URL='<الرابط بدون pooler>' npx drizzle-kit migrate
DATABASE_URL='<الرابط بدون pooler>' npx tsx src/db/seed.ts
```

</div>

الأمر الثاني يمسح البيانات ويعيد البيانات التجريبية، فاستخدمه أيضاً لإعادة النسخة المنشورة لحالتها الأصلية.

## 3. الموقع على Vercel

1. في [vercel.com](https://vercel.com): **Add New ← Project**، واستورد المستودع من GitHub.
2. **Application Preset:** Next.js (يُكتشف تلقائياً).
3. **Environment Variables:**

   | المتغير | القيمة |
   |---|---|
   | `DATABASE_URL` | رابط Neon **مع** pooler |
   | `SESSION_SECRET` | ناتج `openssl rand -hex 32` |

4. **Deploy.** وبعدها أي `git push` على `main` يعيد النشر تلقائياً.

## ملاحظات

- **لا تضف `ANTHROPIC_API_KEY` في النسخة العامة:** أي زائر يستطيع استهلاك الرصيد. بدونه تعمل طلبات التطوير بالمحاكاة.
- **PDF:** Vercel لا يوفّر Chrome، فيفتح المستند كصفحة طباعة بنفس التنسيق.
- **صور الاستلام:** تُحفظ في `/tmp` (مؤقت). للحفظ الدائم يلزم تخزين سحابي.
- كلمة مرور الحسابات التجريبية معروفة (`Dhurwa@2026`)، فأي زائر يستطيع تعديل البيانات.

## بديل: Docker (Railway أو Render)

المشروع فيه `Dockerfile` يثبّت Chromium (فيعمل PDF مباشرة) ويحفظ المرفقات في `/app/uploads`. عند التشغيل ينفّذ الهجرات، ويعبّي البيانات التجريبية إذا كانت القاعدة فارغة فقط. يحتاج نفس المتغيرين `DATABASE_URL` و`SESSION_SECRET`، وVolume على `/app/uploads` إن توفّر. لإعادة البيانات لحالتها الأصلية: أضف `SEED_ON_START=always`، وانتظر انتهاء النشر، ثم احذفه.

</div>
