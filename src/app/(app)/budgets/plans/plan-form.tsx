"use client";
import { useState } from "react";
import { ActionForm, SubmitButton } from "@/components/forms";
import { submitBudgetPlan } from "../actions";

export function PlanForm({ year }: { year: number }) {
  const [rows, setRows] = useState([0, 1, 2]);
  return (
    <ActionForm action={submitBudgetPlan} resetOnSuccess={false}>
      <input type="hidden" name="year" value={year} />
      <div className="space-y-3">
        {rows.map((r, i) => (
          <div key={r} className="rounded-lg border border-stone-200 p-3">
            <div className="mb-2 flex items-center justify-between text-xs text-stone-500">
              <span>بند {i + 1}</span>
              {rows.length > 1 && (
                <button type="button" className="text-red-600" onClick={() => setRows(rows.filter((x) => x !== r))}>حذف</button>
              )}
            </div>
            <div className="grid grid-cols-[1fr_120px] gap-2">
              <input name="name" placeholder="اسم البند" className="input" />
              <input name="amount" type="number" step="0.01" min="0" placeholder="المبلغ" className="input" />
            </div>
            <input name="justification" placeholder="المبرر" className="input mt-2" />
          </div>
        ))}
      </div>
      <button type="button" className="btn-ghost w-full" onClick={() => setRows([...rows, Math.max(...rows) + 1])}>+ إضافة بند</button>
      <SubmitButton>تقديم الطلب للمالية</SubmitButton>
    </ActionForm>
  );
}
