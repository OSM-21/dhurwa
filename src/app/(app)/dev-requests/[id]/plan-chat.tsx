"use client";
import { Sparkles } from "lucide-react";
import { useEffect, useRef } from "react";
import { ActionForm, SubmitButton } from "@/components/forms";
import { chatOnPlan } from "../actions";

type M = { id: number; role: string; content: string };

export function PlanChat({ id, messages, enabled }: { id: number; messages: M[]; enabled: boolean }) {
  const end = useRef<HTMLDivElement>(null);
  useEffect(() => {
    end.current?.scrollIntoView({ block: "nearest" });
  }, [messages.length]);
  return (
    <div>
      <div className="mb-3 max-h-96 space-y-3 overflow-y-auto pe-1">
        {messages.map((m) => (
          <div key={m.id} className={`flex ${m.role === "user" ? "justify-end" : "justify-start"}`}>
            <div className={`max-w-[85%] whitespace-pre-line rounded-2xl px-3 py-2 text-sm ${m.role === "user" ? "rounded-ee-sm bg-brand-600 text-white" : "rounded-es-sm bg-stone-100"}`}>
              {m.role === "assistant" && <Sparkles className="me-1 inline h-3.5 w-3.5 text-brand-600" />}
              {m.content}
            </div>
          </div>
        ))}
        <div ref={end} />
      </div>
      {enabled ? (
        <ActionForm action={chatOnPlan} className="space-y-2">
          <input type="hidden" name="id" value={id} />
          <textarea name="message" required rows={2} className="input" placeholder="مثال: أضف خطوة لتصدير التقرير PDF، أو: احذف الخطوة 3" />
          <div className="flex flex-wrap gap-1 text-xs">
            {["أضف إشعار بالبريد", "احذف الخطوة 2", "أضف شاشة الإعدادات"].map((s) => (
              <span key={s} className="rounded-full bg-stone-100 px-2 py-0.5 text-stone-600">{s}</span>
            ))}
          </div>
          <SubmitButton pendingText="يعدّل الخطة...">إرسال</SubmitButton>
        </ActionForm>
      ) : (
        <p className="text-xs text-muted">التعديل بالمحادثة متاح لصاحب الطلب في مرحلة المسودة فقط.</p>
      )}
    </div>
  );
}
