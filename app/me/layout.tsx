import { redirect } from "next/navigation";

import { AppShell } from "@/components/layout/app-shell";
import { requireRole } from "@/lib/auth/guards";
import { db } from "@/lib/db";

export default async function StudentLayout({ children }: { children: React.ReactNode }) {
  const user = await requireRole("student", "/me");
  const sp = await db.studentProfile.findUnique({ where: { userId: user.id }, select: { onboardedAt: true } });
  if (!sp?.onboardedAt) redirect("/onboarding/student");
  const open = await db.offer.count({ where: { studentId: user.id, status: { in: ["SENT"] }, expiresAt: { gt: new Date() } } });
  return (
    <AppShell
      user={user}
      section="Student"
      nav={[
        { href: "/me", label: "Home", count: open },
        { href: "/me/profile", label: "My profile" },
        { href: "/me/privacy", label: "Privacy" },
        { href: "/colleges", label: "Colleges", group: "Explore" },
        { href: "/exams", label: "Exams", group: "Explore" },
        { href: "/courses", label: "Courses", group: "Explore" },
      ]}
    >
      {children}
    </AppShell>
  );
}
