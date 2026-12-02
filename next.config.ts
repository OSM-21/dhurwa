import type { NextConfig } from "next";

const nextConfig: NextConfig = {
  // puppeteer يُحمّل وقت التشغيل فقط (لتوليد PDF)
  serverExternalPackages: ["puppeteer-core"],
  experimental: { serverActions: { bodySizeLimit: "6mb" } },
};

export default nextConfig;
