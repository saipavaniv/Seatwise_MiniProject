"use server";

import { signIn, signOut } from "@/lib/auth";

export async function signInWithGoogle(next?: string) {
  await signIn("google", { redirectTo: `/welcome${next ? `?next=${encodeURIComponent(next)}` : ""}` });
}

export async function signOutAction() {
  await signOut({ redirectTo: "/" });
}
