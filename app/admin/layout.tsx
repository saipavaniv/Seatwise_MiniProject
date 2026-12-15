import { AppShell } from "@/components/layout/app-shell";
import { requireRole } from "@/lib/auth/guards";
import { db } from "@/lib/db";

export default async function AdminLayout({ children }: { children: React.ReactNode }) {
  const user = await requireRole("admin", "/admin");
  const [pending, reports] = await Promise.all([db.institutionMember.count({ where: { status: "PENDING" } }), db.report.count({ where: { status: "OPEN" } })]);
  return (
    <AppShell
      user={user}
      section="Admin console"
      nav={[
        { href: "/admin", label: "Overview" },
        { href: "/admin/approvals", label: "College approvals", count: pending },
        { href: "/admin/reports", label: "Student reports", count: reports },
        { href: "/admin/students", label: "Students and records" },
        { href: "/admin/marketplace", label: "Offers and consents" },
        { href: "/admin/payments", label: "Payments and credits" },
        { href: "/admin/exams", label: "Exams and dates", group: "Data" },
        { href: "/admin/intent", label: "Intent Engine", group: "Data" },
        { href: "/admin/data", label: "Datasets and models", group: "Data" },
        { href: "/admin/audit", label: "Audit log", group: "Data" },
      ]}
    >
      {children}
    </AppShell>
  );
}
