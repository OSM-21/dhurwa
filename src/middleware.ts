// حارس أولي: يحوّل من لا يملك كوكي جلسة إلى صفحة الدخول.
// التحقق الحقيقي من التوقيع والصلاحيات يتم في الخادم (getCurrentUser + rbac).
import { NextResponse, type NextRequest } from "next/server";

export function middleware(req: NextRequest) {
  const has = req.cookies.has("dhurwa_session");
  if (!has && !req.nextUrl.pathname.startsWith("/login")) {
    return NextResponse.redirect(new URL("/login", req.url));
  }
  return NextResponse.next();
}

export const config = { matcher: ["/((?!_next|favicon.ico|uploads|api/health).*)"] };
