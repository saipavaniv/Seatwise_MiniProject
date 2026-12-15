/** One place for the product name, so a rename is a one-line change. */
export const BRAND = {
  name: "Seatwise",
  tagline: "Admissions, decided on facts.",
  description:
    "Seatwise shows every Class 12 student in India which exams, courses and colleges their marks open up, using official AISHE, NIRF and JoSAA data, and lets verified colleges reach them only after the student says yes.",
  supportEmail: "support@seatwise.in",
  domain: "seatwise.in",
} as const;

export const siteUrl = () => process.env.NEXT_PUBLIC_SITE_URL || "http://localhost:3000";
