// قواعد تحقق مشتركة
import { z } from "zod";

/** مبلغ مالي: موجب، وبخانتين عشريتين كحد أقصى (يطابق numeric(12,2) في قاعدة البيانات) */
export const moneyAmount = (max = 100_000_000) =>
  z.coerce
    .number({ message: "أدخل مبلغاً صحيحاً" })
    .positive("المبلغ يجب أن يكون أكبر من صفر")
    .max(max, "المبلغ أكبر من المسموح")
    .refine((v) => Math.abs(v * 100 - Math.round(v * 100)) < 1e-6, "المبلغ بخانتين عشريتين كحد أقصى");
