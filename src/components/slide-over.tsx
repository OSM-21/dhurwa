"use client";
// لوحة منزلقة للنماذج: الجدول يأخذ العرض كاملاً، والنموذج يفتح عند الحاجة فقط
import { useEffect, useRef, useState } from "react";
import { Plus, X } from "lucide-react";

export function SlideOver({ label, title, description, children }: { label: string; title: string; description?: string; children: React.ReactNode }) {
  const [open, setOpen] = useState(false);
  const panel = useRef<HTMLDivElement>(null);

  useEffect(() => {
    if (!open) return;
    const onKey = (e: KeyboardEvent) => e.key === "Escape" && setOpen(false);
    // يُغلق بعد نجاح الحفظ (يُطلقه ActionForm)
    const onSaved = () => setTimeout(() => setOpen(false), 900);
    window.addEventListener("keydown", onKey);
    window.addEventListener("action:success", onSaved);
    panel.current?.querySelector<HTMLElement>("input,select,textarea")?.focus();
    return () => {
      window.removeEventListener("keydown", onKey);
      window.removeEventListener("action:success", onSaved);
    };
  }, [open]);

  return (
    <>
      <button type="button" className="btn-primary" onClick={() => setOpen(true)} aria-haspopup="dialog">
        <Plus className="h-4 w-4" /> {label}
      </button>
      <div className={`fixed inset-0 z-50 ${open ? "" : "pointer-events-none"}`} aria-hidden={!open}>
        <div className={`absolute inset-0 bg-ink/30 transition-opacity duration-200 ${open ? "opacity-100" : "opacity-0"}`} onClick={() => setOpen(false)} />
        <div
          ref={panel}
          role="dialog"
          aria-modal="true"
          aria-label={title}
          className={`absolute inset-y-0 left-0 flex w-full max-w-md flex-col bg-white shadow-2xl transition-transform duration-200 ${open ? "translate-x-0" : "-translate-x-full"}`}
        >
          <div className="flex items-start justify-between gap-3 border-b border-line px-6 py-5">
            <div>
              <h2 className="font-display text-lg font-bold">{title}</h2>
              {description && <p className="mt-0.5 text-[13px] text-muted">{description}</p>}
            </div>
            <button type="button" onClick={() => setOpen(false)} className="rounded-md p-1.5 text-muted hover:bg-stone-100 hover:text-ink" aria-label="إغلاق">
              <X className="h-5 w-5" />
            </button>
          </div>
          <div className="flex-1 overflow-y-auto px-6 py-5">{open && children}</div>
        </div>
      </div>
    </>
  );
}
