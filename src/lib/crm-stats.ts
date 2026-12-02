// استعلامات تجميعية لخدمة العملاء: التعويضات الشهرية ولوحة المؤشرات
import "server-only";
import { count, desc, gte, sql } from "drizzle-orm";
import { db, schema as s } from "@/db";

/** إجمالي التعويضات لكل شهر (آخر 12 شهراً) */
export async function monthlyCompensations() {
  const month = sql<string>`to_char(date_trunc('month', ${s.compensations.createdAt} at time zone 'Asia/Riyadh'), 'YYYY-MM')`;
  return db
    .select({
      month,
      total: sql<string>`sum(${s.compensations.value})`,
      count: count(),
      refund: sql<string>`coalesce(sum(${s.compensations.value}) filter (where ${s.compensations.type} = 'REFUND'), 0)`,
      coupon: sql<string>`coalesce(sum(${s.compensations.value}) filter (where ${s.compensations.type} = 'COUPON'), 0)`,
      freeItem: sql<string>`coalesce(sum(${s.compensations.value}) filter (where ${s.compensations.type} = 'FREE_ITEM'), 0)`,
    })
    .from(s.compensations)
    .where(gte(s.compensations.createdAt, sql`date_trunc('month', now()) - interval '11 months'`))
    .groupBy(month)
    .orderBy(desc(month));
}

export async function dashboardStats() {
  const monthStart = sql`date_trunc('month', now())`;
  const [tickets] = await db
    .select({
      total: count(),
      open: sql<number>`count(*) filter (where ${s.tickets.status} <> 'CLOSED')`.mapWith(Number),
      thisMonth: sql<number>`count(*) filter (where ${s.tickets.createdAt} >= ${monthStart})`.mapWith(Number),
    })
    .from(s.tickets);
  const [comp] = await db
    .select({ month: sql<string>`coalesce(sum(${s.compensations.value}) filter (where ${s.compensations.createdAt} >= ${monthStart}), 0)` })
    .from(s.compensations);
  const [rating] = await db.select({ avg: sql<string>`coalesce(avg(${s.ratings.score}), 0)`, n: count() }).from(s.ratings);
  const [pendingOps] = await db.select({ n: count() }).from(s.operationalActions).where(sql`${s.operationalActions.status} <> 'CLOSED'`);

  // استعلام بأسماء جداول صريحة (aliases) لأن الاستعلامات الفرعية المترابطة تحتاج تمييز العمود
  const { rows: byBranch } = await db.execute<{ branch: string; tickets: number; open: number; comp: string; avg_rating: string | null }>(sql`
    select b.name as branch,
      (select count(*)::int from tickets t where t.branch_id = b.id) as tickets,
      (select count(*)::int from tickets t where t.branch_id = b.id and t.status <> 'CLOSED') as open,
      (select coalesce(sum(c.value), 0) from compensations c join tickets t on t.id = c.ticket_id where t.branch_id = b.id) as comp,
      (select avg(r.score) from ratings r where r.branch_id = b.id) as avg_rating
    from branches b order by b.name`);

  const byType = await db
    .select({ type: s.tickets.type, n: count() })
    .from(s.tickets)
    .groupBy(s.tickets.type)
    .orderBy(desc(count()));

  return {
    tickets,
    compMonth: Number(comp.month),
    avgRating: Number(rating.avg),
    ratingsCount: rating.n,
    pendingOps: pendingOps.n,
    byBranch: byBranch.map((b) => ({ branch: b.branch, tickets: b.tickets, open: b.open, comp: Number(b.comp), avgRating: b.avg_rating ? Number(b.avg_rating) : null })),
    byType,
  };
}

