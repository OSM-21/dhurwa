#!/bin/sh
# تشغيل نسخة الإنتاج: الهجرات ← البيانات التجريبية (أول مرة فقط) ← السيرفر
set -e
npx drizzle-kit migrate
if [ "$SEED_ON_START" = "always" ] || node scripts/db-empty.mjs; then
  echo "تعبئة البيانات التجريبية..."
  npx tsx src/db/seed.ts
fi
exec npx next start -p "${PORT:-3000}" -H 0.0.0.0
