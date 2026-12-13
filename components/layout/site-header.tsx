import Link from "next/link";

import { buttonClass } from "@/components/ui/button";
import { optionalUser, homeFor } from "@/lib/auth/guards";

import { Logo } from "./logo";

const NAV = [
  { href: "/colleges", label: "Colleges" },
  { href: "/exams", label: "Exams" },
  { href: "/courses", label: "Courses" },
  { href: "/for-colleges", label: "For colleges" },
];

export async function SiteHeader() {
  const user = await optionalUser();
  return (
    <header className="sticky top-0 z-40 border-b border-rule bg-cream/90 backdrop-blur-md">
      <div className="mx-auto flex h-14 max-w-6xl items-center gap-8 px-6">
        <Logo />
        <nav className="hidden items-center gap-6 text-[13.5px] text-ink-2 md:flex">
          {NAV.map((n) => (
            <Link key={n.href} href={n.href} className="relative py-1 transition-colors hover:text-brand after:absolute after:inset-x-0 after:-bottom-0.5 after:h-[2px] after:origin-left after:scale-x-0 after:bg-accent after:transition-transform after:duration-300 hover:after:scale-x-100">
              {n.label}
            </Link>
          ))}
        </nav>
        <div className="ml-auto flex items-center gap-2">
          {user ? (
            <Link href={homeFor(user.role)} className={buttonClass("primary", "sm")}>
              {user.role === "institution" ? "Admissions desk" : user.role === "admin" ? "Admin" : "My dashboard"}
            </Link>
          ) : (
            <>
              <Link href="/signin" className={buttonClass("ghost", "sm")}>Sign in</Link>
              <Link href="/signin?intent=student" className={buttonClass("primary", "sm")}>Create profile</Link>
            </>
          )}
        </div>
      </div>
      <nav className="flex gap-5 overflow-x-auto border-t border-rule px-6 py-2.5 text-[13px] text-ink-2 md:hidden">
        {NAV.map((n) => (
          <Link key={n.href} href={n.href} className="whitespace-nowrap">{n.label}</Link>
        ))}
      </nav>
    </header>
  );
}
