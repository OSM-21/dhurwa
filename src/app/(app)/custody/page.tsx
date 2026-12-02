import Link from "next/link";
import { and, asc, desc, eq, type SQL } from "drizzle-orm";
import { db, schema as s } from "@/db";
import { pageGuard } from "@/lib/guard";
import { custodyScope, hasRole } from "@/lib/rbac";
import { CUSTODY_STATUS } from "@/lib/labels";
import { date, money } from "@/lib/format";
import { Card, Empty, Field, PageHeader, StatusBadge } from "@/components/ui";
import { ActionForm, SubmitButton } from "@/components/forms";
import { SlideOver } from "@/components/slide-over";
import { createCustody } from "./actions";

export const metadata = { title: "العهد" };

type SP = Promise<{ status?: string; dept?: string; emp?: string }>;

export default async function CustodyPage({ searchParams }: { searchParams: SP }) {
  const user = await pageGuard("custody");
  const sp = await searchParams;

  // الفلاتر + نطاق الصلاحية دائماً
  const where: (SQL | undefined)[] = [custodyScope(user)];
  if (sp.status && sp.status in CUSTODY_STATUS) where.push(eq(s.custodies.status, sp.status as never));
  if (sp.dept) where.push(eq(s.custodies.departmentId, Number(sp.dept)));
  if (sp.emp) where.push(eq(s.custodies.employeeId, Number(sp.emp)));

  const rows = await db.query.custodies.findMany({
    where: and(...where),
    with: { employee: true, department: true },
    orderBy: desc(s.custodies.createdAt),
  });

  // الموظفون المتاحون في الفلتر والنموذج حسب النطاق
  const empWhere = user.role === "DEPT_MANAGER" ? eq(s.employees.departmentId, user.departmentId ?? -1) : undefined;
  const employees = await db.query.employees.findMany({ where: empWhere, with: { department: true }, orderBy: asc(s.employees.name) });
  const departments = hasRole(user, "HR", "ADMIN") ? await db.query.departments.findMany({ orderBy: asc(s.departments.name) }) : [];
  const canCreate = hasRole(user, "DEPT_MANAGER", "ADMIN");

  return (
    <>
      <PageHeader
        title="العهد"
        subtitle={user.role === "DEPT_MANAGER" ? `عهد قسم ${user.departmentName}` : "كل عهد الشركة — من الطلب حتى الإغلاق"}
        actions={
          canCreate && (
            <SlideOver label="طلب عهدة" title="طلب عهدة جديد" description="يصل للموارد البشرية للاعتماد ثم التسليم">
              <ActionForm action={createCustody}>
                <Field label="الموظف">
                  <select name="employeeId" required className="input" defaultValue="">
                    <option value="" disabled>
                      اختر...
                    </option>
                    {employees.map((e) => (
                      <option key={e.id} value={e.id}>
                        {e.name} — {e.jobTitle}
                      </option>
                    ))}
                  </select>
                </Field>
                <Field label="نوع العهدة">
                  <input name="type" required list="custody-types" className="input" placeholder="لابتوب، جوال، سيارة..." />
                  <datalist id="custody-types">
                    {["لابتوب", "جوال", "شاشة", "سيارة", "كاميرا", "أدوات", "بطاقة وقود"].map((t) => (
                      <option key={t} value={t} />
                    ))}
                  </datalist>
                </Field>
                <Field label="الوصف">
                  <textarea name="description" required rows={2} className="input" placeholder="الموديل، الرقم التسلسلي..." />
                </Field>
                <Field label="القيمة (ر.س)">
                  <input name="value" type="number" step="0.01" min="0.01" required className="input" />
                </Field>
                <SubmitButton>إرسال الطلب</SubmitButton>
              </ActionForm>
            </SlideOver>
          )
        }
      />
      <div>
        <Card>
          <form className="mb-4 grid gap-3 sm:grid-cols-4">
            <select name="status" aria-label="تصفية بالحالة" defaultValue={sp.status ?? ""} className="input">
              <option value="">كل الحالات</option>
              {Object.entries(CUSTODY_STATUS).map(([k, [l]]) => (
                <option key={k} value={k}>
                  {l}
                </option>
              ))}
            </select>
            {departments.length > 0 && (
              <select name="dept" aria-label="تصفية بالقسم" defaultValue={sp.dept ?? ""} className="input">
                <option value="">كل الأقسام</option>
                {departments.map((d) => (
                  <option key={d.id} value={d.id}>
                    {d.name}
                  </option>
                ))}
              </select>
            )}
            <select name="emp" aria-label="تصفية بالموظف" defaultValue={sp.emp ?? ""} className="input">
              <option value="">كل الموظفين</option>
              {employees.map((e) => (
                <option key={e.id} value={e.id}>
                  {e.name}
                </option>
              ))}
            </select>
            <div className="flex gap-2">
              <button className="btn-primary flex-1">تصفية</button>
              <Link href="/custody" className="btn-ghost">
                مسح
              </Link>
            </div>
          </form>
          {rows.length ? (
            <div className="table-wrap">
              <table className="tbl">
                <thead>
                  <tr>
                    <th className="opt">#</th>
                    <th>الموظف</th>
                    <th className="opt">النوع</th>
                    <th className="opt">القسم</th>
                    <th>القيمة</th>
                    <th>الحالة</th>
                    <th className="opt">التاريخ</th>
                  </tr>
                </thead>
                <tbody>
                  {rows.map((c) => (
                    <tr key={c.id}>
                      <td className="opt">
                        <Link className="link tabular" href={`/custody/${c.id}`}>
                          {c.id}
                        </Link>
                      </td>
                      <td>
                        <Link href={`/custody/${c.id}`} className="font-medium hover:text-brand-700">
                          {c.employee.name}
                        </Link>
                        <div className="max-w-56 truncate text-xs text-muted">{c.description}</div>
                      </td>
                      <td className="opt whitespace-nowrap">{c.type}</td>
                      <td className="opt whitespace-nowrap">{c.department.name}</td>
                      <td className="tabular whitespace-nowrap">{money(c.value)}</td>
                      <td>
                        <StatusBadge map={CUSTODY_STATUS} value={c.status} />
                      </td>
                      <td className="opt tabular whitespace-nowrap text-muted">{date(c.createdAt)}</td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          ) : (
            <Empty>لا توجد عهد مطابقة</Empty>
          )}
        </Card>
      </div>
    </>
  );
}
