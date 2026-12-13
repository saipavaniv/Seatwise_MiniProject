/**
 * Known admission routes for an institution, from facts we hold rather than guesses:
 * JoSAA membership, the university the college reports to in AISHE, and a few universities that run their own test.
 */
export type RouteInst = { name: string; josaaType: string | null; universityType: string | null; universityName: string | null; category: string; ownership: string | null };

const OWN_TESTS: { match: RegExp; exam: string }[] = [
  { match: /vellore institute of technology|\bvit\b/i, exam: "viteee" },
  { match: /srm institute of science|srm university/i, exam: "srmjeee" },
  { match: /manipal|sikkim manipal/i, exam: "met" },
  { match: /birla institute of technology (and|&) science|bits pilani/i, exam: "bitsat" },
  { match: /national law (school|university)|nalsar|\bnlu\b/i, exam: "clat" },
  { match: /national institute of fashion technology|\bnift\b/i, exam: "nift" },
  { match: /institute of hotel management/i, exam: "nchm-jee" },
  { match: /indian institute of management,? indore/i, exam: "ipmat" },
];

export function routesFor(i: RouteInst): { exam: string; why: string }[] {
  const out: { exam: string; why: string }[] = [];
  if (i.josaaType === "IIT") out.push({ exam: "jee-advanced", why: "IITs admit through JEE Advanced and JoSAA" });
  if (i.josaaType && i.josaaType !== "IIT") out.push({ exam: "jee-main", why: `${i.josaaType === "GFTI" ? "Government-funded institutes" : `${i.josaaType}s`} admit through JEE Main and JoSAA` });
  const names = `${i.name} ${i.universityName ?? ""}`;
  for (const t of OWN_TESTS) if (t.match.test(names) && !out.some((o) => o.exam === t.exam)) out.push({ exam: t.exam, why: "Runs or uses this test for its own admissions" });
  if (i.universityType === "Central University") out.push({ exam: "cuet-ug", why: `Affiliated to ${i.universityName ?? "a central university"}, which admits through CUET UG` });
  return out;
}
