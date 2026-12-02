import { redirect } from "next/navigation";
import { getCurrentUser } from "@/lib/auth";
import { LoginForm } from "./login-form";
import { Logo } from "@/components/logo";

export const metadata = { title: "تسجيل الدخول" };

export default async function LoginPage() {
  if (await getCurrentUser()) redirect("/");
  return (
    <main className="grid min-h-screen lg:grid-cols-2">
      <div className="hidden flex-col justify-between bg-brand-900 p-12 text-white lg:flex">
        <Logo light />
        <div>
          <h2 className="text-4xl font-bold leading-tight">كل أنظمة الشركة<br />في مكان واحد.</h2>
          <p className="mt-4 max-w-md text-brand-100/80">
            العهد، الميزانيات، خدمة العملاء، الأصناف والمستندات، وطلبات التطوير — بصلاحيات واضحة لكل دور.
          </p>
        </div>
        <p className="text-sm text-brand-100/60">شركة ذروة السعود — droua.com</p>
      </div>
      <div className="flex items-center justify-center p-6">
        <div className="w-full max-w-md">
          <div className="mb-8 lg:hidden"><Logo /></div>
          <h1 className="text-2xl font-bold">تسجيل الدخول</h1>
          <p className="mb-6 mt-1 text-sm text-stone-500">ادخل بحسابك أو اختر حساباً تجريبياً</p>
          <LoginForm />
        </div>
      </div>
    </main>
  );
}

