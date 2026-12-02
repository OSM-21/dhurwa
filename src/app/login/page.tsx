import { redirect } from "next/navigation";
import { getCurrentUser } from "@/lib/auth";
import { LoginForm } from "./login-form";
import { Contours, Logo } from "@/components/logo";

export const metadata = { title: "تسجيل الدخول" };

const MODULES = ["العهد", "ميزانيات الأقسام", "خدمة العملاء", "الأصناف والمستندات", "طلبات التطوير"];

export default async function LoginPage() {
  if (await getCurrentUser()) redirect("/");
  return (
    <main className="grid min-h-screen lg:grid-cols-[minmax(0,1fr)_minmax(0,1.05fr)]">
      {/* النموذج */}
      <section className="flex items-center justify-center px-5 py-10 sm:px-10">
        <div className="w-full max-w-[420px]">
          <div className="mb-10"><Logo /></div>
          <h1 className="font-display text-[28px] font-bold leading-[1.5]">تسجيل الدخول</h1>
          <p className="mb-8 mt-1 text-[14px] text-muted">ادخل ببريد العمل، أو اختر حساباً تجريبياً للدخول مباشرة.</p>
          <LoginForm />
        </div>
      </section>

      {/* الجانب البصري */}
      <aside className="relative hidden overflow-hidden bg-ink text-white lg:block">
        <Contours className="absolute inset-x-0 bottom-0 h-[62%] w-full text-brand-200/35" />
        <div className="absolute inset-x-0 bottom-0 h-1/3 bg-gradient-to-t from-ink to-transparent" />
        <div className="relative flex h-full flex-col justify-between p-14">
          <p className="text-sm text-white/55">شركة ذروة الصعود</p>
          <div className="mb-[28vh]">
            <h2 className="font-display text-[44px] font-bold leading-[1.45]">
              أنظمة الشركة كلها
              <br />
              في منصة واحدة
            </h2>
            <ul className="mt-6 flex max-w-md flex-wrap gap-2">
              {MODULES.map((m) => (
                <li key={m} className="rounded-full bg-white/8 px-3 py-1 text-[13px] text-white/75 ring-1 ring-inset ring-white/15">{m}</li>
              ))}
            </ul>
          </div>
          <p className="relative text-xs text-white/40">droua.com</p>
        </div>
      </aside>
    </main>
  );
}
