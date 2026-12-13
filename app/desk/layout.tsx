import { AppShell } from "@/components/layout/app-shell";
import { Notice } from "@/components/ui/bits";
import { requireInstitution } from "@/lib/auth/guards";
import { creditBalance } from "@/lib/credits";
import { db } from "@/lib/db";
import { titleCase } from "@/lib/utils";

export default async function DeskLayout({ children }: { children: React.ReactNode }) {
  const { user, institution, approved, member } = await requireInstitution("/desk");
  const [balance, awaiting] = await Promise.all([
    creditBalance(institution.id),
    db.consent.count({ where: { institutionId: institution.id, unlock: null, withdrawnAt: null, expiresAt: { gt: new Date() }, via: "OFFER_ACCEPTED" } }),
  ]);
  return (
    <AppShell
      user={user}
      section={`Admissions desk · ${titleCase(institution.name)}`}
      nav={[
        { href: "/desk", label: "Overview" },
        { href: "/desk/students", label: "Find students" },
        { href: "/desk/offers", label: "Offers sent" },
        { href: "/desk/contacts", label: "Contacts", count: awaiting },
        { href: "/desk/programmes", label: "Programmes and fees", group: "Your college" },
        { href: "/desk/credits", label: `Credits · ${balance}`, group: "Your college" },
        { href: `/colleges/${institution.slug}`, label: "Public page", group: "Your college" },
      ]}
      banner={
        !approved ? (
          <div className="mb-6">
            <Notice tone="accent" title={member.status === "REJECTED" ? "Claim not approved" : "Waiting for approval"}>
              {member.status === "REJECTED"
                ? (member.note ?? "Contact support@seatwise.in.")
                : "A Seatwise reviewer is checking your claim against the AISHE directory and your official email. You can look around; offers and unlocking open after approval."}
            </Notice>
          </div>
        ) : null
      }
    >
      {children}
    </AppShell>
  );
}
