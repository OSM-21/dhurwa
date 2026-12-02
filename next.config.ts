import type { NextConfig } from "next";

const nextConfig: NextConfig = {
  // إخفاء زر أدوات التطوير، وتحديد جذر المشروع (يمنع تحذير lockfiles المتعددة)
  devIndicators: false,
  outputFileTracingRoot: process.cwd(),
  // puppeteer يُحمّل وقت التشغيل فقط (لتوليد PDF)
  serverExternalPackages: ["puppeteer-core"],
  experimental: { serverActions: { bodySizeLimit: "6mb" } },
};

export default nextConfig;
