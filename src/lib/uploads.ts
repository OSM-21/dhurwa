import path from "node:path";

/**
 * مجلد المرفقات. محلياً وفي Docker: ./uploads داخل المشروع.
 * على Vercel مجلد المشروع للقراءة فقط، فنستخدم /tmp (مؤقت: قد يختفي الملف بعد فترة).
 * يمكن تحديده يدوياً بـ UPLOAD_DIR.
 */
export const UPLOAD_ROOT =
  process.env.UPLOAD_DIR || (process.env.VERCEL ? "/tmp/uploads" : path.join(process.cwd(), "uploads"));
