import Link from "next/link";

import { BRAND } from "@/lib/brand";

import { CookieSettingsLink } from "./cookie-settings-link";
import { Mark } from "./logo";

export function SiteFooter() {
  return (
    <footer className="bg-night text-cream">
      <div className="mx-auto grid max-w-6xl gap-10 px-6 py-12 md:grid-cols-[1.4fr_1fr_1fr_1fr]">
        <div>
          <div className="flex items-center gap-2">
            <Mark />
            <span className="display text-xl font-semibold">{BRAND.name}</span>
          </div>
          <p className="mt-3 max-w-xs text-sm leading-relaxed text-cream/60">
            Admission facts from public records, and a fair way for colleges to reach students who want to hear from them.
          </p>
        </div>
        <FooterCol title="Students" links={[["Colleges", "/colleges"], ["Exams and dates", "/exams"], ["Course guides", "/courses"], ["NIRF rankings", "/rankings"], ["JoSAA cut-offs", "/cutoffs"]]} />
        <FooterCol title="Colleges" links={[["How it works", "/for-colleges"], ["Pricing", "/for-colleges#pricing"], ["Claim your college", "/signin?intent=college"]]} />
        <FooterCol title="Trust" links={[["Data and methods", "/methodology"], ["Privacy", "/privacy"], ["Terms", "/terms"]]} extra={<CookieSettingsLink />} />
      </div>
      <div className="border-t border-white/10">
        <div className="mx-auto flex max-w-6xl flex-wrap justify-between gap-2 px-6 py-4 font-mono text-[11px] text-cream/40">
          <span>Data: AISHE · NIRF (nirfindia.org) · JoSAA (josaa.nic.in). Seatwise is not affiliated with any of them.</span>
          <span>© {new Date().getFullYear()} {BRAND.name}</span>
        </div>
      </div>
    </footer>
  );
}

function FooterCol({ title, links, extra }: { title: string; links: [string, string][]; extra?: React.ReactNode }) {
  return (
    <div>
      <div className="mb-3 font-mono text-[11px] uppercase tracking-[0.12em] text-accent">{title}</div>
      <ul className="space-y-2 text-sm">
        {links.map(([l, h]) => (
          <li key={h}>
            <Link href={h} className="text-cream/75 transition-colors hover:text-white">{l}</Link>
          </li>
        ))}
        {extra ? <li>{extra}</li> : null}
      </ul>
    </div>
  );
}
