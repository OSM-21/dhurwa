"use client";
// نموذج موحد يستدعي Server Action ويعرض رسالة النجاح/الخطأ
import { useActionState, useEffect, useRef, useState } from "react";
import { useFormStatus } from "react-dom";
import type { ActionState } from "@/lib/actions";

type Act = (prev: ActionState, fd: FormData) => Promise<ActionState>;

export function SubmitButton({ children, className = "btn-primary", pendingText = "جارٍ التنفيذ..." }: { children: React.ReactNode; className?: string; pendingText?: string }) {
  const { pending } = useFormStatus();
  return (
    <button type="submit" disabled={pending} className={className}>
      {pending ? pendingText : children}
    </button>
  );
}

export function ActionForm({
  action,
  children,
  className = "space-y-4",
  resetOnSuccess = true,
  onSuccess,
}: {
  action: Act;
  children: React.ReactNode;
  className?: string;
  resetOnSuccess?: boolean;
  onSuccess?: () => void;
}) {
  const [state, formAction] = useActionState(action, null);
  const ref = useRef<HTMLFormElement>(null);
  useEffect(() => {
    if (state?.ok) {
      if (resetOnSuccess) ref.current?.reset();
      window.dispatchEvent(new Event("action:success"));
      onSuccess?.();
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [state]);
  return (
    <form ref={ref} action={formAction} className={className}>
      {children}
      {state?.error && <div role="alert" className="rounded-lg bg-red-50 px-3 py-2 text-sm text-red-700 ring-1 ring-red-200">{state.error}</div>}
      {state?.ok && state.message && (
        <div role="status" className="rounded-lg bg-emerald-50 px-3 py-2 text-sm text-emerald-700 ring-1 ring-emerald-200">{state.message}</div>
      )}
    </form>
  );
}

/** زر إجراء واحد (مثل اعتماد) — مع حقل سبب اختياري/إلزامي يظهر عند الضغط */
export function ActionButton({
  action,
  fields,
  label,
  tone = "primary",
  requiresNote,
  notePlaceholder = "السبب",
  confirm,
}: {
  action: Act;
  fields: Record<string, string | number>;
  label: string;
  tone?: "primary" | "danger" | "neutral";
  requiresNote?: boolean;
  notePlaceholder?: string;
  confirm?: string;
}) {
  const [open, setOpen] = useState(false);
  const [state, formAction] = useActionState(action, null);
  const cls = tone === "danger" ? "btn-danger" : tone === "neutral" ? "btn-ghost" : "btn-primary";
  const hidden = Object.entries(fields).map(([k, v]) => <input key={k} type="hidden" name={k} value={v} />);

  if (requiresNote && !open)
    return (
      <button type="button" className={cls} onClick={() => setOpen(true)}>
        {label}
      </button>
    );

  return (
    <form
      action={formAction}
      onSubmit={(e) => {
        if (confirm && !window.confirm(confirm)) e.preventDefault();
      }}
      className={requiresNote ? "flex w-full flex-col gap-2 rounded-lg border border-line p-3 sm:flex-row" : "inline-flex flex-col gap-1"}
    >
      {hidden}
      {requiresNote && <input name="note" required minLength={3} placeholder={notePlaceholder} className="input" autoFocus />}
      <div className="flex gap-2">
        <SubmitButton className={cls}>{label}</SubmitButton>
        {requiresNote && (
          <button type="button" className="btn-ghost" onClick={() => setOpen(false)}>
            إلغاء
          </button>
        )}
      </div>
      {state?.error && <span role="alert" className="text-xs text-red-600">{state.error}</span>}
    </form>
  );
}
