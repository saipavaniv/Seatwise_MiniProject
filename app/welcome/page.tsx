import { redirect } from "next/navigation";

import { homeFor, requireUser } from "@/lib/auth/guards";
import { mergeAnonymousHistory } from "@/lib/intent/server";

/** Landing spot after Google sign-in: attach this browser's anonymous history, then route by role. */
export default async function Welcome({ searchParams }: { searchParams: Promise<{ next?: string }> }) {
  const user = await requireUser("/welcome");
  await mergeAnonymousHistory(user.id);
  const { next } = await searchParams;
  redirect(next && next.startsWith("/") && user.role ? next : homeFor(user.role));
}
