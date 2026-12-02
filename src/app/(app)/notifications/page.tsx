import Link from "next/link";
import { and, desc, eq } from "drizzle-orm";
import { revalidatePath } from "next/cache";
import { db, schema as s } from "@/db";
import { requireUser } from "@/lib/auth";
import { dateTime } from "@/lib/format";
import { Card, Empty, PageHeader } from "@/components/ui";

export const metadata = { title: "الإشعارات" };

async function markAllRead() {
  "use server";
  const user = await requireUser();
  await db.update(s.notifications).set({ read: true }).where(and(eq(s.notifications.userId, user.id), eq(s.notifications.read, false)));
  revalidatePath("/", "layout");
}

export default async function NotificationsPage() {
  const user = await requireUser();
  const rows = await db.query.notifications.findMany({
    where: eq(s.notifications.userId, user.id),
    orderBy: desc(s.notifications.createdAt),
    limit: 100,
  });
  return (
    <>
      <PageHeader
        title="الإشعارات"
        subtitle="تصلك عند كل تغيير حالة يخصك"
        actions={<form action={markAllRead}><button className="btn-ghost">تعليم الكل كمقروء</button></form>}
      />
      <Card>
        {rows.length ? (
          <ul className="divide-y divide-stone-100">
            {rows.map((x) => (
              <li key={x.id} className="flex flex-wrap items-center justify-between gap-2 py-3">
                <Link href={x.link ?? "#"} className={`text-sm hover:text-brand-700 ${x.read ? "text-stone-500" : "font-medium"}`}>
                  {!x.read && <span className="me-2 inline-block h-2 w-2 rounded-full bg-brand-500" />}
                  {x.title}
                </Link>
                <span className="text-xs text-stone-400">{dateTime(x.createdAt)}</span>
              </li>
            ))}
          </ul>
        ) : (
          <Empty>لا توجد إشعارات</Empty>
        )}
      </Card>
    </>
  );
}
