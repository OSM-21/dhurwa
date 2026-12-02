// حارس الصفحات: يتحقق من الدخول وصلاحية الوحدة، ويعرض 404 بدل كشف وجود الصفحة
import "server-only";
import { notFound } from "next/navigation";
import { requireUser } from "./auth";
import { canAccess, type Module } from "./rbac";

export async function pageGuard(module: Module) {
  const user = await requireUser();
  if (!canAccess(user, module)) notFound();
  return user;
}
