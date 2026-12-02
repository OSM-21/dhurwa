// الدخول والجلسة: JWT موقّع بـ jose داخل كوكي httpOnly
import "server-only";
import { SignJWT, jwtVerify } from "jose";
import { cookies } from "next/headers";
import { redirect } from "next/navigation";
import { cache } from "react";
import { eq } from "drizzle-orm";
import { db, schema } from "@/db";
import type { Role } from "./rbac";

export const SESSION_COOKIE = "dhurwa_session";
const MAX_AGE = 60 * 60 * 8; // 8 ساعات

function secret() {
  const s = process.env.SESSION_SECRET;
  if (!s || s.length < 16) throw new Error("SESSION_SECRET غير مضبوط في .env");
  return new TextEncoder().encode(s);
}

export async function createSession(userId: number) {
  const token = await new SignJWT({ uid: userId })
    .setProtectedHeader({ alg: "HS256" })
    .setIssuedAt()
    .setExpirationTime(`${MAX_AGE}s`)
    .sign(secret());
  (await cookies()).set(SESSION_COOKIE, token, {
    httpOnly: true,
    sameSite: "lax",
    secure: process.env.NODE_ENV === "production",
    path: "/",
    maxAge: MAX_AGE,
  });
}

export async function destroySession() {
  (await cookies()).delete(SESSION_COOKIE);
}

export type SessionUser = {
  id: number;
  name: string;
  email: string;
  role: Role;
  departmentId: number | null;
  departmentName: string | null;
  branchId: number | null;
  branchName: string | null;
};

// يقرأ المستخدم من قاعدة البيانات في كل طلب (وليس من التوكن فقط)
// حتى ينعكس أي تغيير في الدور أو القسم فوراً. cache() يمنع تكرار الاستعلام داخل نفس الطلب.
export const getCurrentUser = cache(async (): Promise<SessionUser | null> => {
  const token = (await cookies()).get(SESSION_COOKIE)?.value;
  if (!token) return null;
  try {
    const { payload } = await jwtVerify(token, secret());
    const uid = Number(payload.uid);
    const u = await db.query.users.findFirst({
      where: eq(schema.users.id, uid),
      with: { department: true, branch: true },
    });
    if (!u) return null;
    return {
      id: u.id,
      name: u.name,
      email: u.email,
      role: u.role,
      departmentId: u.departmentId,
      departmentName: u.department?.name ?? null,
      branchId: u.branchId,
      branchName: u.branch?.name ?? null,
    };
  } catch {
    return null;
  }
});

export async function requireUser(): Promise<SessionUser> {
  const user = await getCurrentUser();
  if (!user) redirect("/login");
  return user;
}
