import Link from "next/link";

export default function NotFound() {
  return (
    <main className="grid min-h-[70vh] place-items-center p-6 text-center">
      <div>
        <div className="tabular text-6xl font-bold text-brand-600">404</div>
        <h1 className="mt-2 text-xl font-semibold">الصفحة غير موجودة أو ليست ضمن صلاحياتك</h1>
        <Link href="/" className="btn-primary mt-6">العودة للرئيسية</Link>
      </div>
    </main>
  );
}
