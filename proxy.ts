import { NextResponse, type NextRequest } from "next/server";

/** Cheap first gate: no session cookie → sign in. Role checks happen on the server in lib/auth/guards.ts. */
const SESSION_COOKIES = ["authjs.session-token", "__Secure-authjs.session-token"];

export function proxy(request: NextRequest) {
  if (SESSION_COOKIES.some((n) => request.cookies.has(n))) return NextResponse.next();
  const url = request.nextUrl.clone();
  url.pathname = "/signin";
  url.search = `?next=${encodeURIComponent(request.nextUrl.pathname + request.nextUrl.search)}`;
  return NextResponse.redirect(url);
}

export const config = { matcher: ["/me/:path*", "/desk/:path*", "/admin/:path*", "/onboarding/:path*"] };
