import { AcknowledgeWarning } from "@/components/desk/desk-buttons";
import { AppShell } from "@/components/layout/app-shell";
import { Notice } from "@/components/ui/bits";
import { requireInstitution } from "@/lib/auth/guards";
import { creditBalance } from "@/lib/credits";
import { db } from "@/lib/db";
import { reportReasonLabel } from "@/lib/privacy";
import { fmtDate, titleCase } from "@/lib/utils";

export default async function DeskLayout({ children }: { children: React.ReactNode }) {
  const { user, institution, approved, member } = await requireInstitution("/desk");
  const [balance, warnings, awaiting] = await Promise.all([
    creditBalance(institution.id),
    db.collegeWarning.findMany({ where: { institutionId: institution.id, acknowledgedAt: null }, orderBy: { createdAt: "desc" }, take: 3 }),
    db.consent.count({ where: { institutionId: institution.id, unlock: null, withdrawnAt: null, expiresAt: { gt: new Date() }, via: "OFFER_ACCEPTED" } }),
  ]);
  const paused = !!institution.offersPausedUntil && institution.offersPausedUntil > new Date();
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
        warnings.length || paused ? (
          <div className="mb-6 space-y-3">
            {paused ? <Notice tone="danger" title="New offers are paused">After student complaints, Seatwise has paused new offers until {fmtDate(institution.offersPausedUntil!)}. Your existing contacts still work.</Notice> : null}
            {warnings.map((w) => (
              <Notice key={w.id} tone="danger" title={`Warning from Seatwise · ${reportReasonLabel(w.reason)}`}>
                <p>{w.message}</p>
                <p className="mt-1 text-xs">Based on {w.reportCount} anonymous {w.reportCount === 1 ? "report" : "reports"} from students. Seatwise does not share who reported. Repeated complaints pause your offers.</p>
                <div className="mt-2"><AcknowledgeWarning id={w.id} /></div>
              </Notice>
            ))}
          </div>
        ) : !approved ? (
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
