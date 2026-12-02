// تحويل فكرة إلى خطة: Claude API إن وُجد المفتاح، وإلا المحاكاة المحلية.
// المخرجات يُتحقق منها بـ zod دائماً — لا نثق بشكل رد النموذج.
import "server-only";
import { z } from "zod";
import type { DevPlan } from "@/db/schema";
import { generatePlanMock, refinePlanMock } from "./ai-mock";

const PlanSchema = z.object({
  goal: z.string().min(5),
  steps: z.array(z.string().min(2)).min(1).max(20),
  screens: z.array(z.string().min(2)).min(1).max(15),
});

const SYSTEM = `أنت محلل أنظمة في شركة سعودية تبني منصة داخلية اسمها «ذروة» فيها وحدات: العهد، الميزانيات، خدمة العملاء، الأصناف والمستندات، طلبات التطوير.
مهمتك تحويل فكرة مدير القسم إلى خطة تطوير منظمة بالعربية.
أجب دائماً بكائن JSON فقط بدون أي نص آخر وبدون markdown، بالشكل:
{"reply": "رد قصير للمستخدم", "plan": {"goal": "هدف واحد واضح", "steps": ["خطوة", "..."], "screens": ["شاشة متأثرة", "..."]}}
الخطوات عملية ومرتبة (4 إلى 10)، والشاشات من شاشات المنصة أو شاشات جديدة مسماة بوضوح.`;

type Msg = { role: "user" | "assistant"; content: string };

async function callClaude(messages: Msg[]): Promise<{ plan: DevPlan; reply: string }> {
  const res = await fetch("https://api.anthropic.com/v1/messages", {
    method: "POST",
    headers: {
      "content-type": "application/json",
      "x-api-key": process.env.ANTHROPIC_API_KEY!,
      "anthropic-version": "2023-06-01",
    },
    body: JSON.stringify({
      model: process.env.AI_MODEL || "claude-sonnet-5-5",
      max_tokens: 1500,
      system: SYSTEM,
      messages,
    }),
    signal: AbortSignal.timeout(45000),
  });
  if (!res.ok) throw new Error(`Claude API ${res.status}: ${await res.text()}`);
  const data = (await res.json()) as { content: { type: string; text?: string }[] };
  const text = data.content.find((c) => c.type === "text")?.text ?? "";
  const json = JSON.parse(text.slice(text.indexOf("{"), text.lastIndexOf("}") + 1));
  return { plan: PlanSchema.parse(json.plan), reply: String(json.reply ?? "تم تحديث الخطة.") };
}

export const aiEnabled = () => Boolean(process.env.ANTHROPIC_API_KEY);

export async function generatePlan(title: string, idea: string): Promise<{ plan: DevPlan; source: "claude" | "mock" }> {
  if (aiEnabled()) {
    try {
      const r = await callClaude([{ role: "user", content: `عنوان الطلب: ${title}\nالفكرة/المشكلة: ${idea}` }]);
      return { plan: r.plan, source: "claude" };
    } catch (e) {
      console.error("[ai] فشل Claude، التحويل للمحاكاة:", e);
    }
  }
  return { plan: generatePlanMock(title, idea), source: "mock" };
}

export async function refinePlan(
  current: DevPlan,
  history: Msg[],
  message: string,
): Promise<{ plan: DevPlan; reply: string; source: "claude" | "mock" }> {
  if (aiEnabled()) {
    try {
      const r = await callClaude([
        ...history.slice(-10),
        { role: "user", content: `الخطة الحالية:\n${JSON.stringify(current)}\n\nطلب التعديل: ${message}\nأعد الخطة كاملة بعد التعديل.` },
      ]);
      return { ...r, source: "claude" };
    } catch (e) {
      console.error("[ai] فشل Claude، التحويل للمحاكاة:", e);
    }
  }
  return { ...refinePlanMock(current, message), source: "mock" };
}
