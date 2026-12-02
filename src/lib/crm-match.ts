// إضافي: ربط تقييمات Google Maps بالتذاكر (لا يوجد رقم طلب) — بالاسم أو النص.
// منطق صافٍ قابل للاختبار: يُعطى التقييم والتذاكر المرشحة، ويرجع أفضل التطابقات مع السبب.

/** توحيد النص العربي: إزالة التشكيل وتوحيد الألف والياء والتاء المربوطة */
export function normalizeAr(s: string): string {
  return s
    .toLowerCase()
    .replace(/[ً-ْـ]/g, "") // التشكيل والتطويل
    .replace(/[إأآا]/g, "ا")
    .replace(/ى/g, "ي")
    .replace(/ة/g, "ه")
    .replace(/[^\p{L}\p{N}\s-]/gu, " ")
    .replace(/\s+/g, " ")
    .trim();
}

const STOP = new Set(["من", "في", "على", "الى", "عن", "مع", "هذا", "هذه", "كان", "ما", "لا", "تم", "بعد", "قبل", "جدا", "المره", "طلب", "طلبي"]);
const words = (s: string) => new Set(normalizeAr(s).split(" ").filter((w) => w.length > 2 && !STOP.has(w)));

export const ORDER_RE = /ORD-\d+/i;

export type Candidate = { id: number; orderNumber: string; customerName: string; description: string; branchId: number };
export type Match = { ticketId: number; score: number; reason: string };

export function matchReview(review: { reviewer: string | null; comment: string | null; branchId: number }, tickets: Candidate[]): Match[] {
  const text = review.comment ?? "";
  const order = text.match(ORDER_RE)?.[0]?.toUpperCase();
  const rName = normalizeAr(review.reviewer ?? "");
  const rWords = words(text);

  const out: Match[] = [];
  for (const t of tickets) {
    let score = 0;
    const reasons: string[] = [];
    if (order && t.orderNumber.toUpperCase() === order) {
      score += 100;
      reasons.push(`رقم الطلب ${order} مذكور في النص`);
    }
    const cName = normalizeAr(t.customerName);
    if (rName && cName) {
      if (rName === cName) {
        score += 60;
        reasons.push("الاسم مطابق");
      } else {
        const first = cName.split(" ")[0];
        if (first.length > 2 && rName.includes(first)) {
          score += 25;
          reasons.push("الاسم الأول مطابق");
        }
      }
    }
    const common = [...words(t.description)].filter((w) => rWords.has(w));
    if (common.length) {
      score += Math.min(30, common.length * 12);
      reasons.push(`كلمات مشتركة: ${common.slice(0, 3).join("، ")}`);
    }
    if (t.branchId === review.branchId) score += 10;
    if (score >= 30) out.push({ ticketId: t.id, score, reason: reasons.join(" + ") });
  }
  return out.sort((a, b) => b.score - a.score).slice(0, 3);
}
