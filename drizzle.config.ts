import { defineConfig } from "drizzle-kit";

// تحميل .env إن وُجد (Node 22+)
try { process.loadEnvFile(".env"); } catch {}

export default defineConfig({
  schema: "./src/db/schema.ts",
  out: "./drizzle",
  dialect: "postgresql",
  dbCredentials: { url: process.env.DATABASE_URL! },
});
