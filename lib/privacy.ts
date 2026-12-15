/** Masks for admin screens: enough to tell people apart, never enough to contact them. */
export function maskEmail(email: string | null | undefined) {
  if (!email) return "—";
  const [user, domain] = email.split("@");
  if (!user || !domain) return "•••";
  return `${user.slice(0, 1)}•••@${domain}`;
}

export function maskPhone(phone: string | null | undefined) {
  if (!phone) return "—";
  return "••••••" + phone.slice(-2).replace(/\D/g, "•");
}

export const REPORT_REASONS = [
  { key: "HARASSMENT", label: "Harassment or threats" },
  { key: "TOO_MANY_CALLS", label: "Too many calls or messages" },
  { key: "ASKED_FOR_MONEY", label: "Asked for money or a fee to hold a seat" },
  { key: "MISLEADING", label: "Misleading offer or false promises" },
  { key: "MISUSED_DATA", label: "Shared or misused my details" },
  { key: "OFF_PLATFORM", label: "Contacted me without my consent" },
  { key: "OTHER", label: "Something else" },
] as const;
export type ReportReason = (typeof REPORT_REASONS)[number]["key"];
export const reportReasonLabel = (k: string) => REPORT_REASONS.find((r) => r.key === k)?.label ?? k;
export const WARNING_PAUSE_DAYS = 14;
