import { randomBytes } from "node:crypto";

import { NextResponse } from "next/server";
import { z } from "zod";

import { db } from "@/lib/db";
import { AID_COOKIE, CONSENT_COOKIE } from "@/lib/intent/server";

const Body = z.object({ personalise: z.boolean(), analytics: z.boolean() });
const YEAR = 60 * 60 * 24 * 180;

/** Stores the cookie choice. The anonymous id is created only when personalisation is allowed. */
export async function POST(req: Request) {
  const parsed = Body.safeParse(await req.json().catch(() => null));
  if (!parsed.success) return NextResponse.json({ error: "bad request" }, { status: 400 });
  const { personalise, analytics } = parsed.data;
  const res = NextResponse.json({ ok: true });
  const secure = process.env.NODE_ENV === "production";
  res.cookies.set(CONSENT_COOKIE, `${personalise ? "p1" : "p0"}.${analytics ? "a1" : "a0"}`, { path: "/", maxAge: YEAR, sameSite: "lax", secure });
  const existing = req.headers.get("cookie")?.match(/(?:^|; )sw_aid=([^;]+)/)?.[1];
  let aid = existing ?? null;
  if (personalise) {
    aid = existing ?? randomBytes(12).toString("base64url");
    res.cookies.set(AID_COOKIE, aid, { path: "/", maxAge: YEAR, sameSite: "lax", httpOnly: true, secure });
  } else if (existing) {
    res.cookies.delete(AID_COOKIE);
    await db.intentEvent.deleteMany({ where: { anonymousId: existing, userId: null } });
  }
  await db.cookieConsentLog.create({ data: { anonymousId: aid ?? "none", personalise, analytics, userAgent: req.headers.get("user-agent")?.slice(0, 200) } });
  return res;
}
