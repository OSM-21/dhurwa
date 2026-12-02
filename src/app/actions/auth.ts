"use server";
import bcrypt from "bcryptjs";
import { eq } from "drizzle-orm";
import { redirect } from "next/navigation";
import { z } from "zod";
import { db, schema } from "@/db";
import { createSession, destroySession } from "@/lib/auth";
import type { ActionState } from "@/lib/actions";

const LoginSchema = z.object({
  email: z.string().trim().toLowerCase().email("البريد غير صحيح"),
  password: z.string().min(1, "أدخل كلمة المرور"),
});

export async function login(_prev: ActionState, fd: FormData): Promise<ActionState> {
  const parsed = LoginSchema.safeParse({ email: fd.get("email"), password: fd.get("password") });
  if (!parsed.success) return { error: parsed.error.issues[0].message };
  const user = await db.query.users.findFirst({ where: eq(schema.users.email, parsed.data.email) });
  // رسالة واحدة للحالتين حتى لا نكشف وجود البريد
  if (!user || !(await bcrypt.compare(parsed.data.password, user.passwordHash)))
    return { error: "البريد أو كلمة المرور غير صحيحة" };
  await createSession(user.id);
  redirect("/");
}

export async function logout() {
  await destroySession();
  redirect("/login");
}
