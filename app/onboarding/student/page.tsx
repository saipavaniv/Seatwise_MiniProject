import { redirect } from "next/navigation";

import { requireRole } from "@/lib/auth/guards";
import { COURSES } from "@/lib/courses";
import { db } from "@/lib/db";
import { examCatalog } from "@/lib/exams-server";
import { intentFor } from "@/lib/intent/server";
import { STATES } from "@/lib/recommend/branches";

import { Wizard } from "./wizard";

export default async function StudentOnboarding() {
  const user = await requireRole("student", "/onboarding/student");
  const sp = await db.studentProfile.findUnique({ where: { userId: user.id } });
  if (sp?.onboardedAt) redirect("/me");
  const [intent, catalog] = await Promise.all([intentFor({ userId: user.id }), examCatalog()]);
  // What they browsed before signing in pre-selects courses (only ones we can map) and states.
  const families = intent.branches.filter((b) => b.key !== "Other").slice(0, 2).map((b) => b.key);
  const guessedCourses = COURSES.filter((c) => c.family && families.includes(c.family) && c.group === "Engineering").map((c) => c.slug).slice(0, 2);
  const guessedStates = intent.states.slice(0, 2).map((s) => s.key);
  const now = new Date();
  const thisYear = now.getFullYear();
  const boardYear = now.getMonth() >= 5 ? thisYear + 1 : thisYear;
  return (
    <div>
      <Wizard catalog={catalog} states={[...STATES]} guessedCourses={guessedCourses} guessedStates={guessedStates} firstName={user.name?.split(" ")[0] ?? null} thisYear={thisYear} boardYear={boardYear} />
    </div>
  );
}
