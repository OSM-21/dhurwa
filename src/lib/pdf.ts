// توليد PDF عربي: HTML بخط عربي مضمّن + اتجاه RTL + حدود صفحة A4، ثم Chrome (puppeteer) يطبعه.
// لماذا Chrome؟ مكتبات PDF في JS لا تدعم تشكيل الحروف العربية (اتصال الحروف) بشكل موثوق.
import "server-only";
import { existsSync, readFileSync } from "node:fs";
import path from "node:path";
import type { Browser } from "puppeteer-core";
import { templateToHtml } from "./templates";

const fontDir = path.join(process.cwd(), "node_modules/@fontsource/ibm-plex-sans-arabic/files");
let fontCss: string | null = null;
function fonts() {
  if (fontCss) return fontCss;
  const face = (w: number, subset: string) => {
    const f = path.join(fontDir, `ibm-plex-sans-arabic-${subset}-${w}-normal.woff2`);
    return existsSync(f)
      ? `@font-face{font-family:Plex;font-weight:${w};src:url(data:font/woff2;base64,${readFileSync(f).toString("base64")}) format("woff2");}`
      : "";
  };
  fontCss = [400, 700].flatMap((w) => [face(w, "arabic"), face(w, "latin")]).join("\n");
  return fontCss;
}

export function documentHtml(title: string, filledBody: string, opts: { autoPrint?: boolean } = {}) {
  const today = new Intl.DateTimeFormat("ar-SA-u-nu-latn-ca-gregory", { dateStyle: "long" }).format(new Date());
  return `<!DOCTYPE html><html lang="ar" dir="rtl"><head><meta charset="utf-8"><title>${title.replace(/</g, "")}</title>
<style>
${fonts()}
@page { size: A4; margin: 18mm 16mm 20mm 16mm; }
* { box-sizing: border-box; }
body { font-family: Plex, "Segoe UI", Tahoma, sans-serif; color:#172126; font-size: 12.5pt; line-height: 1.9; margin:0; }
.head { display:flex; justify-content:space-between; align-items:center; border-bottom: 2px solid #0e7563; padding-bottom: 8px; margin-bottom: 18px; }
.brand { display:flex; align-items:center; gap:8px; font-weight:700; font-size: 15pt; color:#0e7563; }
.brand small { display:block; font-weight:400; font-size:9pt; color:#6b7280; }
.meta { font-size: 9.5pt; color:#6b7280; text-align:left; }
h1 { font-size: 18pt; text-align:center; margin: 4px 0 10px; }
h2 { font-size: 13.5pt; margin: 14px 0 4px; color:#0c5d50; }
p { margin: 4px 0; text-align: justify; }
.sp { height: 6px; }
hr { border: 0; border-top: 1px solid #d6d3d1; margin: 10px 0; }
table { width:100%; border-collapse: collapse; margin: 10px 0; page-break-inside: avoid; }
th, td { border: 1px solid #a8a29e; padding: 6px 10px; text-align: right; }
th { background:#eefaf7; width: 32%; }
tr:first-child th { background:#0e7563; color:#fff; }
.sigs { display:flex; gap: 24px; margin-top: 44px; page-break-inside: avoid; }
.sig { flex:1; text-align:center; font-size: 11pt; }
.sig-line { border-bottom: 1px solid #172126; height: 48px; margin-bottom: 6px; }
.foot { display:none; }
@media screen { body { max-width: 210mm; margin: 20px auto; padding: 18mm 16mm; background:#fff; box-shadow: 0 2px 20px rgba(0,0,0,.08);} html{background:#f5f5f4} .foot{display:block;text-align:center;font-size:9pt;color:#9ca3af;margin-top:30px} }
</style></head><body>
<div class="head">
  <div class="brand"><svg width="30" height="30" viewBox="0 0 34 34"><rect width="34" height="34" rx="9" fill="#0e7563"/><path d="M7 25 L14 13 L18 19 L21 15 L27 25 Z" fill="#fff"/></svg>
  <div>شركة ذروة السعود<small>Droua Alsaoud Company</small></div></div>
  <div class="meta">تاريخ الإصدار: ${today}<br/>منصة ذروة — مستندات «أوراق»</div>
</div>
${templateToHtml(filledBody)}
<div class="foot">صدر هذا المستند إلكترونياً من منصة ذروة — droua.com</div>
${opts.autoPrint ? "<script>window.onload=()=>setTimeout(()=>window.print(),300)</script>" : ""}
</body></html>`;
}

const CHROME_CANDIDATES = [
  process.env.CHROME_PATH,
  "/usr/bin/google-chrome",
  "/usr/bin/google-chrome-stable",
  "/usr/bin/chromium",
  "/usr/bin/chromium-browser",
  "/Applications/Google Chrome.app/Contents/MacOS/Google Chrome",
  "C:\\Program Files\\Google\\Chrome\\Application\\chrome.exe",
].filter(Boolean) as string[];

let browserPromise: Promise<Browser> | null = null;

async function browser(): Promise<Browser | null> {
  const exe = CHROME_CANDIDATES.find((p) => existsSync(p));
  if (!exe) return null;
  if (!browserPromise) {
    const puppeteer = await import("puppeteer-core");
    browserPromise = puppeteer.launch({ executablePath: exe, headless: true, args: ["--no-sandbox", "--disable-dev-shm-usage", "--font-render-hinting=none"] });
    browserPromise.catch(() => (browserPromise = null));
  }
  return browserPromise;
}

/** يرجع PDF، أو null إن لم يتوفر Chrome (فيُعرض HTML قابل للطباعة بدلاً منه) */
export async function renderPdf(html: string): Promise<Uint8Array | null> {
  const b = await browser().catch(() => null);
  if (!b) return null;
  const page = await b.newPage();
  try {
    await page.setContent(html, { waitUntil: "load" });
    await page.evaluateHandle("document.fonts.ready");
    // تذييل بأرقام الصفحات في كل صفحة
    return await page.pdf({
      format: "A4",
      printBackground: true,
      preferCSSPageSize: true,
      displayHeaderFooter: true,
      headerTemplate: "<span></span>",
      footerTemplate: `<div style="width:100%;font-size:8px;color:#9ca3af;text-align:center;font-family:sans-serif">droua.com — <span class="pageNumber"></span> / <span class="totalPages"></span></div>`,
    });
  } finally {
    await page.close();
  }
}
