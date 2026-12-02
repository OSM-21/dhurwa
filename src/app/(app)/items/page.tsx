import Link from "next/link";
import { and, asc, eq, ilike, or, type SQL } from "drizzle-orm";
import { db, schema as s } from "@/db";
import { pageGuard } from "@/lib/guard";
import { itemScope } from "@/lib/rbac";
import { money } from "@/lib/format";
import { Badge, Card, Empty, Field, PageHeader } from "@/components/ui";
import { ActionForm, SubmitButton } from "@/components/forms";
import { SlideOver } from "@/components/slide-over";
import { createItem, updateItemAccess } from "./actions";

export const metadata = { title: "الأصناف الموحدة" };

export default async function ItemsPage({ searchParams }: { searchParams: Promise<{ q?: string; cat?: string; edit?: string }> }) {
  const user = await pageGuard("items");
  const sp = await searchParams;
  const isAdmin = user.role === "ADMIN";
  const where: (SQL | undefined)[] = [itemScope(user)];
  if (sp.q) where.push(or(ilike(s.items.name, `%${sp.q}%`), ilike(s.items.sku, `%${sp.q}%`)));
  if (sp.cat) where.push(eq(s.items.category, sp.cat));

  const items = await db.query.items.findMany({
    where: and(...where),
    with: { departments: { with: { department: true } } },
    orderBy: asc(s.items.sku),
  });
  const categories = (await db.selectDistinct({ c: s.items.category }).from(s.items).where(itemScope(user)).orderBy(s.items.category)).map(
    (r) => r.c,
  );
  const departments = isAdmin ? await db.query.departments.findMany({ orderBy: asc(s.departments.name) }) : [];
  const editing = isAdmin && sp.edit ? items.find((i) => i.id === Number(sp.edit)) : undefined;

  return (
    <>
      <PageHeader
        title="الأصناف الموحدة"
        subtitle={
          isAdmin ? "كتالوج واحد للشركة كلها — حدد لكل صنف الأقسام التي تراه" : `الأصناف المتاحة لقسم ${user.departmentName ?? "—"}`
        }
        actions={
          isAdmin && (
            <SlideOver label="صنف جديد" title="صنف جديد" description="حدد الأقسام التي ترى الصنف في الكتالوج">
              <ActionForm action={createItem}>
                <div className="grid grid-cols-2 gap-3">
                  <Field label="الرمز">
                    <input name="sku" required placeholder="IT-004" dir="ltr" className="input text-left" />
                  </Field>
                  <Field label="الوحدة">
                    <input name="unit" required className="input" />
                  </Field>
                </div>
                <Field label="اسم الصنف">
                  <input name="name" required className="input" />
                </Field>
                <div className="grid grid-cols-2 gap-3">
                  <Field label="التصنيف">
                    <input name="category" required list="cats" className="input" />
                  </Field>
                  <Field label="السعر">
                    <input name="price" type="number" step="0.01" min="0" required className="input" />
                  </Field>
                </div>
                <datalist id="cats">
                  {categories.map((c) => (
                    <option key={c} value={c} />
                  ))}
                </datalist>
                <div>
                  <span className="label">الأقسام التي تراه</span>
                  <DeptChecks departments={departments} checked={[]} />
                </div>
                <SubmitButton>إضافة</SubmitButton>
              </ActionForm>
            </SlideOver>
          )
        }
      />
      {/* العمود الجانبي يُحجز فقط إذا كان للمستخدم نموذج فيه */}
      <div className={`grid gap-6 ${editing ? "xl:grid-cols-[minmax(0,1fr)_340px]" : ""}`}>
        <Card>
          <form className="mb-4 grid gap-2 sm:grid-cols-[1fr_200px_auto]">
            <input name="q" aria-label="بحث" defaultValue={sp.q} placeholder="ابحث بالاسم أو الرمز" className="input" />
            <select name="cat" aria-label="تصفية بالتصنيف" defaultValue={sp.cat ?? ""} className="input">
              <option value="">كل التصنيفات</option>
              {categories.map((c) => (
                <option key={c} value={c}>
                  {c}
                </option>
              ))}
            </select>
            <button className="btn-primary">بحث</button>
          </form>
          {items.length ? (
            <div className="table-wrap">
              <table className="tbl">
                <thead>
                  <tr>
                    <th>الرمز</th>
                    <th>الصنف</th>
                    <th className="opt">التصنيف</th>
                    <th className="opt">الوحدة</th>
                    <th>السعر</th>
                    {isAdmin && <th>الأقسام التي تراه</th>}
                  </tr>
                </thead>
                <tbody>
                  {items.map((i) => (
                    <tr key={i.id}>
                      <td className="tabular whitespace-nowrap" dir="ltr">
                        {i.sku}
                      </td>
                      <td className="min-w-[160px] font-medium">{i.name}</td>
                      <td className="opt whitespace-nowrap">{i.category}</td>
                      <td className="opt whitespace-nowrap">{i.unit}</td>
                      <td className="tabular whitespace-nowrap">{money(i.price)}</td>
                      {isAdmin && (
                        <td>
                          <div className="flex min-w-[220px] flex-wrap items-center gap-1">
                            {i.departments.map((d) => (
                              <Badge key={d.departmentId} tone="gray" dot={false}>
                                {d.department.name}
                              </Badge>
                            ))}
                            <Link href={`/items?edit=${i.id}`} className="link ms-1 text-xs">
                              تعديل
                            </Link>
                          </div>
                        </td>
                      )}
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          ) : (
            <Empty>{user.departmentId || isAdmin ? "لا توجد أصناف مطابقة" : "لا توجد أصناف متاحة لك"}</Empty>
          )}
        </Card>

        {editing && (
          <div className="space-y-6">
            {editing && (
              <Card
                title={`أقسام الصنف: ${editing.name}`}
                actions={
                  <Link href="/items" className="text-sm text-muted">
                    إغلاق
                  </Link>
                }
              >
                <ActionForm action={updateItemAccess} resetOnSuccess={false}>
                  <input type="hidden" name="itemId" value={editing.id} />
                  <DeptChecks departments={departments} checked={editing.departments.map((d) => d.departmentId)} />
                  <SubmitButton>حفظ</SubmitButton>
                </ActionForm>
              </Card>
            )}
          </div>
        )}
      </div>
    </>
  );
}

function DeptChecks({ departments, checked }: { departments: { id: number; name: string }[]; checked: number[] }) {
  return (
    <div className="grid grid-cols-2 gap-2">
      {departments.map((d) => (
        <label key={d.id} className="flex items-center gap-2 rounded-md border border-line px-2 py-1.5 text-sm">
          <input type="checkbox" name="departments" value={d.id} defaultChecked={checked.includes(d.id)} className="accent-brand-600" />
          {d.name}
        </label>
      ))}
    </div>
  );
}
