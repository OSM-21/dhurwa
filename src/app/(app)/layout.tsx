import { and, count, eq } from "drizzle-orm";
import { db, schema } from "@/db";
import { requireUser } from "@/lib/auth";
import { canAccess, ROLE_LABELS } from "@/lib/rbac";
import { logout } from "@/app/actions/auth";
import { Shell, type NavItem } from "@/components/shell";

export const dynamic = "force-dynamic";

export default async function AppLayout({ children }: { children: React.ReactNode }) {
  const user = await requireUser();
  const [{ n }] = await db
    .select({ n: count() })
    .from(schema.notifications)
    .where(and(eq(schema.notifications.userId, user.id), eq(schema.notifications.read, false)));

  // القائمة تُبنى حسب الدور (للعرض فقط — كل صفحة تتحقق من الصلاحية بنفسها)
  const nav: NavItem[] = [{ href: "/", label: "الرئيسية", icon: "◉" }];
  if (canAccess(user, "custody")) nav.push({ href: "/custody", label: "العهد", icon: "▣" });
  if (canAccess(user, "budgets"))
    nav.push({
      href: "/budgets", label: "ميزانيات الأقسام", icon: "◔",
      children: [
        { href: "/budgets", label: "الميزانيات" },
        { href: "/budgets/exceptions", label: "طلبات الاستثناء" },
        { href: "/budgets/plans", label: "ميزانية السنة القادمة" },
      ],
    });
  if (canAccess(user, "crm"))
    nav.push({
      href: "/crm", label: "خدمة العملاء", icon: "☏",
      children: [
        ...(user.role !== "BRANCH_MANAGER" ? [{ href: "/crm/dashboard", label: "لوحة المؤشرات" }] : []),
        { href: "/crm", label: "التذاكر" },
        { href: "/crm/actions", label: "الإجراءات التشغيلية" },
        { href: "/crm/ratings", label: "التقييمات" },
        ...(user.role !== "BRANCH_MANAGER" ? [{ href: "/crm/compensations", label: "التعويضات الشهرية" }] : []),
      ],
    });
  if (canAccess(user, "items")) nav.push({ href: "/items", label: "الأصناف الموحدة", icon: "▤" });
  if (canAccess(user, "documents")) nav.push({ href: "/documents", label: "مستندات «أوراق»", icon: "✎" });
  if (canAccess(user, "dev")) nav.push({ href: "/dev-requests", label: "طلبات التطوير", icon: "✦" });

  return (
    <Shell
      nav={nav}
      unread={n}
      logout={logout}
      user={{ name: user.name, roleLabel: ROLE_LABELS[user.role], scope: user.branchName ?? user.departmentName }}
    >
      {children}
    </Shell>
  );
}
