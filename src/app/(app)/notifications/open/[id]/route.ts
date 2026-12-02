// فتح إشعار: يعلّمه كمقروء ثم يوجّه لصفحته (فينقص عدّاد الجرس)
import { and, eq } from "drizzle-orm";
import { NextResponse } from "next/server";
import { db, schema as s } from "@/db";
import { getCurrentUser } from "@/lib/auth";

export async function GET(req: Request, { params }: { params: Promise<{ id: string }> }) {
  const user = await getCurrentUser();
  if (!user) return NextResponse.redirect(new URL("/login", req.url));
  const id = Number((await params).id);
  // شرط userId يمنع تعليم إشعارات مستخدم آخر
  const [n] = await db
    .update(s.notifications)
    .set({ read: true })
    .where(and(eq(s.notifications.id, id), eq(s.notifications.userId, user.id)))
    .returning();
  // الروابط داخلية فقط (تبدأ بـ / وليست //) لمنع إعادة التوجيه لموقع خارجي
  const to = n?.link && n.link.startsWith("/") && !n.link.startsWith("//") ? n.link : "/notifications";
  return NextResponse.redirect(new URL(to, req.url));
}
