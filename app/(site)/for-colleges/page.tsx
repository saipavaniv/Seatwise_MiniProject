import type { Metadata } from "next";

import { ButtonLink } from "@/components/ui/button";
import { CREDIT_BACK_HOURS, MAX_ACTIVE_OFFERS_PER_STUDENT, PACKS, WEEKLY_OFFER_CAP } from "@/lib/credits";
import { fmtInr } from "@/lib/utils";

export const metadata: Metadata = { title: "For colleges: reach students who fit your seats", description: "Find anonymous student profiles by rank, marks and course. Send offers. Pay one credit only when a student accepts and shares their details." };

export default function ForColleges() {
  return (
    <>
      <section className="border-b border-rule">
        <div className="mx-auto grid max-w-6xl gap-10 px-6 py-16 md:grid-cols-[1.3fr_1fr]">
          <div>
            <div className="font-mono text-[11px] uppercase tracking-[0.12em] text-brand">For admission teams</div>
            <h1 className="mt-4 display text-[42px] font-medium leading-[1.05] md:text-[56px]">Students who want to hear from you. Nobody else.</h1>
            <p className="mt-5 max-w-xl text-[16px] leading-relaxed text-ink-2">
              Bought lead lists are full of students who never asked to be called. On Seatwise you see anonymous profiles of students who opted in, make them an
              offer, and pay only when one says yes and chooses to share their details.
            </p>
            <div className="mt-8 flex gap-3">
              <ButtonLink href="/signin?intent=college" size="lg">Claim your college</ButtonLink>
              <ButtonLink href="#pricing" size="lg" variant="secondary">Pricing</ButtonLink>
            </div>
          </div>
          <dl className="self-center overflow-hidden rounded-xl bg-night p-2 shadow-[0_24px_60px_-28px_rgba(38,29,25,0.6)]">
            {[
              ["Verified", "Every claim checked against the AISHE directory and an official email."],
              ["Consent-first", "Contact details open only after the student accepts and picks the fields."],
              [`${CREDIT_BACK_HOURS}-hour credit-back`, "If the student changes their mind within two days, your credit returns."],
            ].map(([t, d]) => (
              <div key={t} className="flex gap-4 rounded-lg px-5 py-4 text-cream">
                <span className="mt-1.5 size-2 shrink-0 rotate-45 bg-accent" />
                <div><dt className="display text-lg font-medium">{t}</dt><dd className="mt-0.5 text-sm text-cream/65">{d}</dd></div>
              </div>
            ))}
          </dl>
        </div>
      </section>

      <section className="mx-auto max-w-6xl px-6 py-16">
        <h2 className="display text-[26px] font-medium">How it works</h2>
        <ol className="mt-8 grid gap-px overflow-hidden rounded-lg border border-rule bg-rule md:grid-cols-4">
          {[
            ["Claim", "Find your institution in the AISHE directory and request access. Approval usually takes a working day."],
            ["Find", "Filter by course, rank band, marks band, home state and scholarship need. See each student's chance at your programmes."],
            ["Offer", "Seat, fee, scholarship and an expiry. A model estimates the chance it is accepted, given the student's other offers."],
            ["Connect", "When a student accepts, spend one credit to see the details they chose, and message them on Seatwise."],
          ].map(([t, d], i) => (
            <li key={t} className="bg-paper p-5">
              <div className="display text-[28px] font-medium text-brand">{String(i + 1).padStart(2, "0")}</div>
              <div className="mt-2 font-semibold">{t}</div>
              <p className="mt-1 text-sm leading-relaxed text-muted">{d}</p>
            </li>
          ))}
        </ol>
      </section>

      <section id="pricing" className="border-y border-rule bg-paper">
        <div className="mx-auto max-w-6xl px-6 py-16">
          <h2 className="display text-[26px] font-medium">Pricing</h2>
          <p className="mt-2 text-sm text-muted">Pay with UPI, cards or net banking through Razorpay. Credits do not expire during the admission season. GST extra.</p>
          <div className="mt-8 overflow-hidden rounded-lg border border-rule bg-paper">
            <table className="w-full text-sm">
              <thead><tr className="bg-wash text-left text-xs text-muted"><th className="px-5 py-2 font-medium">Pack</th><th className="px-5 py-2 font-medium">Connect Credits</th><th className="px-5 py-2 font-medium">Per contact</th><th className="px-5 py-2 text-right font-medium">Price</th></tr></thead>
              <tbody>
                {Object.values(PACKS).map((p) => (
                  <tr key={p.id} className="border-t border-rule">
                    <td className="px-5 py-4"><div className="font-semibold">{p.name}</div><div className="text-xs text-muted">{p.note}</div></td>
                    <td className="num px-5 py-4">{p.credits}</td>
                    <td className="num px-5 py-4">{fmtInr(p.pricePaise / 100 / p.credits)}</td>
                    <td className="num px-5 py-4 text-right text-lg font-semibold">{fmtInr(p.pricePaise / 100)}</td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
          <p className="mt-3 text-sm text-muted">Sending offers is free. Your public page, with NIRF and JoSAA facts and your fees, is free.</p>
        </div>
      </section>

      <section className="mx-auto grid max-w-6xl gap-10 px-6 py-16 md:grid-cols-2">
        <div>
          <h2 className="display text-[26px] font-medium">Rules that keep students answering</h2>
          <p className="mt-2 text-sm text-muted">A marketplace only works if students trust it. These limits protect your reply rate as much as their inbox.</p>
        </div>
        <ul className="space-y-4 text-sm">
          {[
            [`${WEEKLY_OFFER_CAP} offers a week`, "Per college. Make each one count."],
            [`${MAX_ACTIVE_OFFERS_PER_STUDENT} open offers per student`, "A full wallet is not shown new offers until one is answered or expires."],
            ["Respect Score", "Students rate each contact as helpful, pushy or spam. Under 60% with five or more ratings pauses new offers."],
            ["No paid ranking", "Students' recommendations come from cut-offs and their preferences. No college can pay to appear higher."],
          ].map(([t, d]) => (
            <li key={t} className="border-b border-rule pb-4"><div className="font-semibold">{t}</div><div className="mt-0.5 text-muted">{d}</div></li>
          ))}
        </ul>
      </section>
    </>
  );
}
