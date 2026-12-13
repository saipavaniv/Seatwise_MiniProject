/** Broad branch families used for preferences, filters and the Intent Engine. */
export const BRANCH_FAMILIES = [
  { key: "Computer Science", match: /computer|data science|artificial intelligence|software|information technology|mathematics and computing|computational/i },
  { key: "Electronics", match: /electronics|communication|vlsi|instrumentation/i },
  { key: "Electrical", match: /electrical|power/i },
  { key: "Mechanical", match: /mechanical|production|manufacturing|industrial|automobile|mechatronics/i },
  { key: "Civil", match: /civil|structural|infrastructure|environmental/i },
  { key: "Chemical", match: /chemical|polymer|petroleum/i },
  { key: "Aerospace", match: /aerospace|aeronautical/i },
  { key: "Metallurgy & Materials", match: /metallurg|material|ceramic|mining/i },
  { key: "Biotechnology", match: /bio|food|pharma/i },
  { key: "Architecture & Planning", match: /architecture|planning|design/i },
  { key: "Sciences & Economics", match: /physics|chemistry|mathematics|economics|science/i },
] as const;

export type BranchFamily = (typeof BRANCH_FAMILIES)[number]["key"];

export function familyOf(branch: string): BranchFamily | "Other" {
  return BRANCH_FAMILIES.find((f) => f.match.test(branch))?.key ?? "Other";
}

export const CATEGORIES = ["OPEN", "EWS", "OBC-NCL", "SC", "ST"] as const;

export const STATES = [
  "Andhra Pradesh", "Arunachal Pradesh", "Assam", "Bihar", "Chandigarh", "Chhattisgarh", "Delhi", "Goa", "Gujarat", "Haryana",
  "Himachal Pradesh", "Jammu and Kashmir", "Jharkhand", "Karnataka", "Kerala", "Ladakh", "Madhya Pradesh", "Maharashtra", "Manipur",
  "Meghalaya", "Mizoram", "Nagaland", "Odisha", "Puducherry", "Punjab", "Rajasthan", "Sikkim", "Tamil Nadu", "Telangana", "Tripura",
  "Uttar Pradesh", "Uttarakhand", "West Bengal",
] as const;
