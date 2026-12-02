"use client";
// تحديث لحظي: يعيد جلب بيانات الصفحة من الخادم كل N ثانية بدون إعادة تحميل كاملة
import { useRouter } from "next/navigation";
import { useEffect, useState } from "react";

export function AutoRefresh({ seconds }: { seconds: number }) {
  const router = useRouter();
  const [at, setAt] = useState<string>("");
  useEffect(() => {
    setAt(new Date().toLocaleTimeString("ar-SA-u-nu-latn"));
    const t = setInterval(() => {
      router.refresh();
      setAt(new Date().toLocaleTimeString("ar-SA-u-nu-latn"));
    }, seconds * 1000);
    return () => clearInterval(t);
  }, [router, seconds]);
  return (
    <span className="flex items-center gap-2 text-xs text-stone-500">
      <span className="relative flex h-2.5 w-2.5">
        <span className="absolute inline-flex h-full w-full animate-ping rounded-full bg-emerald-400 opacity-75" />
        <span className="relative inline-flex h-2.5 w-2.5 rounded-full bg-emerald-500" />
      </span>
      مباشر — آخر تحديث {at}
    </span>
  );
}
