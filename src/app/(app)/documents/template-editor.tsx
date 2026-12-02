"use client";
import { useState } from "react";
import { ActionForm, SubmitButton } from "@/components/forms";
import { extractVariables } from "@/lib/templates";
import { saveTemplate } from "./actions";

const SAMPLE = `# عنوان المستند
التاريخ: {{التاريخ}}
---
نص المستند مع متغيرات مثل {{اسم_الموظف}}.

| البيان | القيمة |
| الرقم | {{الرقم}} |

[توقيعات: الموظف، المدير]`;

export function TemplateEditor({ initial }: { initial?: { id: number; name: string; slug: string; body: string } }) {
  const [body, setBody] = useState(initial?.body ?? SAMPLE);
  const vars = extractVariables(body);
  return (
    <ActionForm action={saveTemplate} resetOnSuccess={false}>
      {initial && <input type="hidden" name="id" value={initial.id} />}
      <div className="grid grid-cols-2 gap-3">
        <label className="block"><span className="label">اسم القالب</span><input name="name" required defaultValue={initial?.name} className="input" /></label>
        <label className="block"><span className="label">المعرّف (إنجليزي)</span><input name="slug" required defaultValue={initial?.slug} dir="ltr" className="input text-left" placeholder="leave-request" /></label>
      </div>
      <label className="block">
        <span className="label">نص القالب</span>
        <textarea name="body" required rows={14} value={body} onChange={(e) => setBody(e.target.value)} className="input font-mono text-[13px] leading-6" />
      </label>
      <div className="rounded-lg bg-stone-50 p-3 text-xs text-stone-600">
        <div className="mb-1 font-medium">المتغيرات المكتشفة ({vars.length}): {vars.join("، ") || "لا يوجد"}</div>
        التنسيق: <code>{"{{متغير}}"}</code> · <code># عنوان</code> · <code>## عنوان فرعي</code> · <code>| خلية | خلية |</code> للجداول · <code>---</code> فاصل · <code>[توقيعات: أ، ب]</code>
      </div>
      <SubmitButton>حفظ القالب</SubmitButton>
    </ActionForm>
  );
}
