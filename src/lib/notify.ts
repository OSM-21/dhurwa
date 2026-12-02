// الإشعارات داخل المنصة (إضافي): تُنشأ داخل نفس الـ transaction الخاصة بتغيير الحالة
import "server-only";
import { and, eq, inArray } from "drizzle-orm";
import { schema, type Tx } from "@/db";
import type { Role } from "./rbac";

export async function notifyUsers(tx: Tx, userIds: number[], title: string, link?: string) {
  const ids = [...new Set(userIds)];
  if (!ids.length) return;
  await tx.insert(schema.notifications).values(ids.map((userId) => ({ userId, title, link })));
}

export async function notifyRoles(
  tx: Tx,
  roles: Role[],
  title: string,
  link?: string,
  filter?: { departmentId?: number; branchId?: number },
) {
  const conds = [inArray(schema.users.role, roles)];
  if (filter?.departmentId) conds.push(eq(schema.users.departmentId, filter.departmentId));
  if (filter?.branchId) conds.push(eq(schema.users.branchId, filter.branchId));
  const rows = await tx.select({ id: schema.users.id }).from(schema.users).where(and(...conds));
  await notifyUsers(tx, rows.map((r) => r.id), title, link);
}
