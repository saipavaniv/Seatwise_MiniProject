/** One place for the product name, so a rename is a one-line change. */
export const BRAND = {
  name: "Seatwise",
  tagline: "Admissions, decided on facts.",
  description:
    "Seatwise shows Indian students where their rank can get them, using official JoSAA cut-offs and NIRF rankings, and lets verified colleges make offers that students choose to answer.",
  supportEmail: "support@seatwise.in",
  domain: "seatwise.in",
} as const;

export const siteUrl = () => process.env.NEXT_PUBLIC_SITE_URL || "http://localhost:3000";
