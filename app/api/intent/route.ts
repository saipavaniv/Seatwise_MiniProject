import { NextResponse } from "next/server";
import { z } from "zod";

import { auth } from "@/lib/auth";
import { EVENT_WEIGHTS } from "@/lib/intent/engine";
import { recordIntent } from "@/lib/intent/server";

const Body = z.object({
  type: z.enum(Object.keys(EVENT_WEIGHTS) as [keyof typeof EVENT_WEIGHTS, ...(keyof typeof EVENT_WEIGHTS)[]]),
  institutionId: z.string().max(40).optional(),
  programmeId: z.string().max(40).optional(),
  branch: z.string().max(120).optional(),
  state: z.string().max(60).optional(),
});

export async function POST(req: Request) {
  const parsed = Body.safeParse(await req.json().catch(() => null));
  if (!parsed.success) return NextResponse.json({ error: "bad request" }, { status: 400 });
  const session = await auth();
  const { type, ...rest } = parsed.data;
  const recorded = await recordIntent(type, { ...rest, userId: session?.user?.id });
  return NextResponse.json({ recorded });
}
