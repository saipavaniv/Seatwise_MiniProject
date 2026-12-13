import { PrismaAdapter } from "@auth/prisma-adapter";
import NextAuth, { type DefaultSession } from "next-auth";
import Google from "next-auth/providers/google";

import { db } from "@/lib/db";
import type { Role } from "@/lib/generated/prisma/enums";

declare module "next-auth" {
  interface Session {
    user: { id: string; role: Role | null } & DefaultSession["user"];
  }
}

const adminEmails = () =>
  (process.env.ADMIN_EMAILS ?? "")
    .split(",")
    .map((e) => e.trim().toLowerCase())
    .filter(Boolean);

/**
 * Google sign-in with the minimum scopes (openid, email, profile) and database sessions.
 * A new account has no role until onboarding: the person says whether they are a student or a college.
 * Emails listed in ADMIN_EMAILS become admins on their next request; nobody can promote themselves in the UI.
 */
export const { handlers, auth, signIn, signOut } = NextAuth({
  adapter: PrismaAdapter(db as unknown as Parameters<typeof PrismaAdapter>[0]),
  session: { strategy: "database", maxAge: 60 * 60 * 24 * 30, updateAge: 60 * 60 * 24 },
  trustHost: true,
  providers: [Google({ authorization: { params: { scope: "openid email profile", prompt: "select_account" } } })],
  pages: { signIn: "/signin", error: "/signin" },
  callbacks: {
    async session({ session, user }) {
      let role = (user as { role?: Role | null }).role ?? null;
      if (user.email && adminEmails().includes(user.email.toLowerCase()) && role !== "admin") {
        await db.user.update({ where: { id: user.id }, data: { role: "admin" } });
        role = "admin";
      }
      session.user.id = user.id;
      session.user.role = role;
      return session;
    },
  },
  events: {
    async createUser({ user }) {
      if (user.id) await db.auditLog.create({ data: { actorId: user.id, action: "account.created", entity: "User", entityId: user.id } });
    },
  },
});
