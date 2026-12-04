// تقديم مرفقات العهد بعد التحقق من الجلسة ونطاق الصلاحية (الملفات ليست في public)
import { and, eq } from "drizzle-orm";
import { readFile } from "node:fs/promises";
import path from "node:path";
import { db, schema as s } from "@/db";
import { getCurrentUser } from "@/lib/auth";
import { canAccess, custodyScope } from "@/lib/rbac";
import { UPLOAD_ROOT } from "@/lib/uploads";

const TYPES: Record<string, string> = { jpg: "image/jpeg", png: "image/png", webp: "image/webp", pdf: "application/pdf" };

export async function GET(_req: Request, { params }: { params: Promise<{ id: string }> }) {
  const user = await getCurrentUser();
  if (!user || !canAccess(user, "custody")) return new Response("غير مصرح", { status: 403 });
  const id = Number((await params).id);
  const c = await db.query.custodies.findFirst({ where: and(eq(s.custodies.id, id), custodyScope(user)) });
  if (!c?.attachmentPath) return new Response("غير موجود", { status: 404 });
  const file = path.join(UPLOAD_ROOT, "custody", path.basename(c.attachmentPath));
  const buf = await readFile(file).catch(() => null);
  if (!buf) return new Response("غير موجود", { status: 404 });
  const ext = c.attachmentPath.split(".").pop() ?? "";
  return new Response(new Uint8Array(buf), { headers: { "content-type": TYPES[ext] ?? "application/octet-stream", "cache-control": "private, max-age=60", "x-content-type-options": "nosniff" } });
}
