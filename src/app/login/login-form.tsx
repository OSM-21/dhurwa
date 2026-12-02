"use client";
import { useActionState, useRef, useState } from "react";
import { Eye, EyeOff, LogIn } from "lucide-react";
import { login } from "@/app/actions/auth";
import { SubmitButton } from "@/components/forms";

const DEMO_PASSWORD = "Dhurwa@2026";
const DEMO = [
  { email: "admin@droua.test", role: "مدير النظام", who: "عبدالله المدير" },
  { email: "it.manager@droua.test", role: "مدير قسم · التقنية", who: "سارة القحطاني" },
  { email: "marketing.manager@droua.test", role: "مدير قسم · التسويق", who: "فهد العتيبي" },
  { email: "hr@droua.test", role: "الموارد البشرية", who: "نورة الشهري" },
  { email: "finance@droua.test", role: "المالية", who: "خالد الزهراني" },
  { email: "ops@droua.test", role: "العمليات", who: "ريم الدوسري" },
  { email: "olaya.branch@droua.test", role: "مدير فرع العليا", who: "ماجد الحربي" },
  { email: "tahlia.branch@droua.test", role: "مدير فرع التحلية", who: "هند الغامدي" },
];

export function LoginForm() {
  const [state, action] = useActionState(login, null);
  const [show, setShow] = useState(false);
  const form = useRef<HTMLFormElement>(null);
  const email = useRef<HTMLInputElement>(null);
  const pass = useRef<HTMLInputElement>(null);

  // حساب تجريبي: يعبّي البيانات ويدخل مباشرة
  const quick = (e: string) => {
    if (!email.current || !pass.current) return;
    email.current.value = e;
    pass.current.value = DEMO_PASSWORD;
    form.current?.requestSubmit();
  };

  return (
    <>
      <form ref={form} action={action} className="space-y-4">
        <label className="block">
          <span className="label">البريد الإلكتروني</span>
          <input ref={email} name="email" type="email" dir="ltr" required className="input text-left" autoComplete="username" placeholder="name@droua.com" />
        </label>
        <label className="block">
          <span className="label">كلمة المرور</span>
          <span className="relative block">
            <input ref={pass} name="password" type={show ? "text" : "password"} dir="ltr" required className="input pl-10 text-left" autoComplete="current-password" />
            <button type="button" onClick={() => setShow(!show)} className="absolute inset-y-0 left-0 grid w-10 place-items-center text-stone-400 hover:text-ink" aria-label={show ? "إخفاء كلمة المرور" : "إظهار كلمة المرور"}>
              {show ? <EyeOff className="h-4 w-4" /> : <Eye className="h-4 w-4" />}
            </button>
          </span>
        </label>
        {state?.error && <div role="alert" className="rounded-lg bg-red-50 px-3 py-2.5 text-sm text-red-700">{state.error}</div>}
        <SubmitButton className="btn-primary w-full py-3" pendingText="جارٍ الدخول...">
          <LogIn className="h-4 w-4 -scale-x-100" /> دخول
        </SubmitButton>
      </form>

      <div className="mt-10">
        <div className="mb-3 flex items-baseline justify-between">
          <h2 className="text-sm font-semibold text-ink">حسابات تجريبية</h2>
          <span className="text-xs text-muted">كلمة المرور: <span dir="ltr" className="font-medium text-ink-3">{DEMO_PASSWORD}</span></span>
        </div>
        <ul className="divide-y divide-line overflow-hidden rounded-xl border border-line bg-white">
          {DEMO.map((d) => (
            <li key={d.email}>
              <button type="button" onClick={() => quick(d.email)} className="group flex w-full items-center justify-between gap-3 px-4 py-2.5 text-start transition hover:bg-brand-50/60">
                <span>
                  <span className="block text-[13.5px] font-medium text-ink">{d.role}</span>
                  <span className="block text-xs text-muted">{d.who}</span>
                </span>
                <span className="text-xs font-semibold text-brand-700 opacity-0 transition group-hover:opacity-100 group-focus-visible:opacity-100">دخول</span>
              </button>
            </li>
          ))}
        </ul>
      </div>
    </>
  );
}
