// منطق الميزانيات: المتبقي يُحسب دائماً من المصروفات (لا يُخزّن) لتجنب عدم التطابق
import "server-only";
import { eq, inArray, sql } from "drizzle-orm";
import { db, schema as s, type Tx } from "@/db";
import { AppError } from "./rbac";

export class OverBudgetError extends AppError {
  constructor(public remaining: number, public requested: number) {
    super(
      `المبلغ (${requested.toLocaleString("en")}) يتجاوز المتبقي في البند (${remaining.toLocaleString("en")} ر.س). لا يمكن الصرف إلا عبر طلب استثناء.`,
    );
  }
}

/** المصروف لكل بند */
export async function spentByItem(itemIds: number[]): Promise<Map<number, number>> {
  if (!itemIds.length) return new Map();
  const rows = await db
    .select({ itemId: s.expenses.itemId, spent: sql<string>`coalesce(sum(${s.expenses.amount}), 0)` })
    .from(s.expenses)
    .where(inArray(s.expenses.itemId, itemIds))
    .groupBy(s.expenses.itemId);
  return new Map(rows.map((r) => [r.itemId, Number(r.spent)]));
}

/**
 * يسجل مصروفاً مع منع التجاوز.
 * SELECT ... FOR UPDATE يقفل صف البند حتى نهاية الـ transaction،
 * فلو حاول شخصان الصرف من نفس البند في نفس اللحظة، الثاني ينتظر ويرى مصروف الأول — فلا يحدث تجاوز.
 */
export async function recordExpenseTx(
  tx: Tx,
  input: { itemId: number; amount: number; description: string; userId: number; exceptionId?: number },
) {
  const [item] = await tx.select().from(s.budgetItems).where(eq(s.budgetItems.id, input.itemId)).for("update");
  if (!item) throw new AppError("البند غير موجود");
  const [budget] = await tx.select().from(s.budgets).where(eq(s.budgets.id, item.budgetId));
  if (budget.status === "CLOSED") throw new AppError(`ميزانية ${budget.year} مقفلة ولا يمكن الصرف منها`);

  if (!input.exceptionId) {
    const [{ spent }] = await tx
      .select({ spent: sql<string>`coalesce(sum(${s.expenses.amount}), 0)` })
      .from(s.expenses)
      .where(eq(s.expenses.itemId, item.id));
    const remaining = Math.round((item.approvedAmount - Number(spent)) * 100) / 100;
    if (input.amount > remaining) throw new OverBudgetError(remaining, input.amount);
  }

  const [exp] = await tx
    .insert(s.expenses)
    .values({ itemId: item.id, amount: input.amount, description: input.description, createdById: input.userId, exceptionId: input.exceptionId })
    .returning();
  return { expense: exp, budget, item };
}

export async function recordExpense(input: Parameters<typeof recordExpenseTx>[1]) {
  return db.transaction((tx) => recordExpenseTx(tx, input));
}
