// غلاف موحد لكل Server Action: يحوّل الأخطاء المتوقعة إلى رسالة عربية بدل انهيار الصفحة
import "server-only";
import { ZodError } from "zod";
import { AppError, ForbiddenError } from "./rbac";

export type ActionState = { ok?: boolean; error?: string; message?: string } | null;

export function action(fn: (fd: FormData) => Promise<string | void>) {
  return async (_prev: ActionState, fd: FormData): Promise<ActionState> => {
    try {
      const message = await fn(fd);
      return { ok: true, message: message ?? "تم الحفظ" };
    } catch (e) {
      if (e instanceof ForbiddenError || e instanceof AppError) return { error: e.message };
      if (e instanceof ZodError) return { error: e.issues.map((i) => i.message).join("، ") };
      // أخطاء redirect/notFound الخاصة بـ Next يجب أن تمر
      if (e && typeof e === "object" && "digest" in e) throw e;
      console.error(e);
      return { error: "حدث خطأ غير متوقع، حاول مرة أخرى" };
    }
  };
}

export function fdObject(fd: FormData) {
  return Object.fromEntries(Array.from(fd.entries()).filter(([, v]) => typeof v === "string")) as Record<string, string>;
}
