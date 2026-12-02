"use client";
// حقل رفع ملف بالعربي بدل نص المتصفح الافتراضي
import { useState } from "react";
import { Paperclip } from "lucide-react";

export function FilePicker({ name, accept }: { name: string; accept?: string }) {
  const [file, setFile] = useState<string>("");
  return (
    <label className="flex min-w-0 flex-1 cursor-pointer items-center gap-3 rounded-lg border border-dashed border-line bg-white px-3 py-2.5 text-sm transition hover:border-brand-500 focus-within:border-brand-500 focus-within:ring-4 focus-within:ring-brand-100">
      <Paperclip className="h-4 w-4 shrink-0 text-muted" />
      <span className={`truncate ${file ? "text-ink" : "text-muted"}`}>{file || "اختر صورة أو ملف PDF (حتى 5 ميجابايت)"}</span>
      <input type="file" name={name} accept={accept} required className="sr-only" onChange={(e) => setFile(e.target.files?.[0]?.name ?? "")} />
    </label>
  );
}
