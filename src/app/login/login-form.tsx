"use client";
import { useActionState, useRef } from "react";
import { login } from "@/app/actions/auth";
import { SubmitButton } from "@/components/forms";

const DEMO = [
  ["admin@droua.test", "مدير النظام"],
  ["it.manager@droua.test", "مدير قسم (تقنية)"],
  ["marketing.manager@droua.test", "مدير قسم (تسويق)"],
  ["hr@droua.test", "الموارد البشرية"],
  ["finance@droua.test", "المالية"],
  ["ops@droua.test", "العمليات"],
  ["olaya.branch@droua.test", "مدير فرع العليا"],
  ["tahlia.branch@droua.test", "مدير فرع التحلية"],
];

export function LoginForm() {
  const [state, action] = useActionState(login, null);
  const email = useRef<HTMLInputElement>(null);
  const pass = useRef<HTMLInputElement>(null);
  return (
    <>
      <form action={action} className="space-y-4">
        <label className="block">
          <span className="label">البريد الإلكتروني</span>
          <input ref={email} name="email" type="email" dir="ltr" required className="input text-left" autoComplete="username" />
        </label>
        <label className="block">
          <span className="label">كلمة المرور</span>
          <input ref={pass} name="password" type="password" dir="ltr" required className="input text-left" autoComplete="current-password" />
        </label>
        {state?.error && <div className="rounded-lg bg-red-50 px-3 py-2 text-sm text-red-700">{state.error}</div>}
        <SubmitButton className="btn-primary w-full">دخول</SubmitButton>
      </form>
      <div className="mt-8">
        <div className="mb-2 text-xs font-medium text-stone-500">حسابات تجريبية (كلمة المرور: Dhurwa@2026)</div>
        <div className="grid grid-cols-2 gap-2">
          {DEMO.map(([e, l]) => (
            <button
              key={e}
              type="button"
              className="rounded-lg border border-stone-200 bg-white px-3 py-2 text-start text-sm hover:border-brand-500 hover:bg-brand-50"
              onClick={() => {
                if (email.current) email.current.value = e;
                if (pass.current) pass.current.value = "Dhurwa@2026";
              }}
            >
              {l}
            </button>
          ))}
        </div>
      </div>
    </>
  );
}
