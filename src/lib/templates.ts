// محرك قوالب «أوراق»: متغيرات {{اسم_المتغير}} + تنسيق بسيط
//   # عنوان       ## عنوان فرعي
//   | خلية | خلية |  صف جدول
//   ---            فاصل
//   [توقيعات: أ، ب]  خانات توقيع
const VAR_RE = /\{\{\s*([^{}]+?)\s*\}\}/g;

export function extractVariables(body: string): string[] {
  const vars = new Set<string>();
  for (const m of body.matchAll(VAR_RE)) vars.add(m[1].trim());
  return [...vars];
}

export function fillTemplate(body: string, values: Record<string, string>): string {
  return body.replace(VAR_RE, (_, name: string) => values[name.trim()] ?? "");
}

const esc = (s: string) =>
  s.replace(/&/g, "&amp;").replace(/</g, "&lt;").replace(/>/g, "&gt;").replace(/"/g, "&quot;");

/** يحوّل نص القالب بعد التعبئة إلى HTML (مع تهريب أي إدخال من المستخدم) */
export function templateToHtml(text: string): string {
  const lines = text.split(/\r?\n/);
  const out: string[] = [];
  let table: string[][] = [];
  const flushTable = () => {
    if (!table.length) return;
    out.push(
      `<table>${table
        .map((r, i) => `<tr>${r.map((c) => (i === 0 ? `<th>${esc(c)}</th>` : `<td>${esc(c)}</td>`)).join("")}</tr>`)
        .join("")}</table>`,
    );
    table = [];
  };
  for (const raw of lines) {
    const line = raw.trim();
    if (line.startsWith("|")) {
      table.push(line.replace(/^\||\|$/g, "").split("|").map((c) => c.trim()));
      continue;
    }
    flushTable();
    if (!line) out.push(`<div class="sp"></div>`);
    else if (line.startsWith("## ")) out.push(`<h2>${esc(line.slice(3))}</h2>`);
    else if (line.startsWith("# ")) out.push(`<h1>${esc(line.slice(2))}</h1>`);
    else if (line === "---") out.push("<hr/>");
    else if (/^\[توقيعات:(.+)\]$/.test(line)) {
      const names = line.replace(/^\[توقيعات:|\]$/g, "").split(/[،,]/).map((s) => s.trim()).filter(Boolean);
      out.push(
        `<div class="sigs">${names
          .map((n) => `<div class="sig"><div class="sig-line"></div><div>${esc(n)}</div></div>`)
          .join("")}</div>`,
      );
    } else out.push(`<p>${esc(line)}</p>`);
  }
  flushTable();
  return out.join("\n");
}
