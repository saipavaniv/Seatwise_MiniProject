"use client";

import Link from "next/link";
import { useEffect, useState, useTransition } from "react";

import { markOfferSeen, respondToOffer } from "@/app/actions/student";
import { ReportCollege } from "@/components/student/report-college";
import { Prov, Tag } from "@/components/ui/bits";
import { Button } from "@/components/ui/button";
import { Checkbox } from "@/components/ui/field";
import { cn, fmtDate, fmtInr } from "@/lib/utils";

export type WalletOffer = {
  id: string; kind: string; status: string; message: string; scholarshipInr: number; netFeeInr: number | null; createdAt: string; expiresAt: string;
  institution: { id: string; name: string; slug: string; state: string; nirfRank: number | null; josaaType: string | null };
  programme: { branch: string; degreeShort: string | null; lastClosing: number | null } | null;
};

const FIELDS = [["name", "Full name"], ["email", "Email address"], ["phone", "Phone number"], ["marks", "Exact ranks and marks"], ["city", "City and home state"]] as const;

function ExpiryRing({ createdAt, expiresAt }: { createdAt: string; expiresAt: string }) {
  const [now] = useState(() => Date.now());
  const total = new Date(expiresAt).getTime() - new Date(createdAt).getTime();
  const left = Math.max(0, new Date(expiresAt).getTime() - now);
  const frac = total > 0 ? left / total : 0;
  const days = Math.ceil(left / 86_400_000);
  const r = 15;
  const c = 2 * Math.PI * r;
  return (
    <div className="flex items-center gap-2" title={`Expires ${fmtDate(expiresAt)}`}>
      <svg viewBox="0 0 36 36" className="size-9 -rotate-90">
        <circle cx="18" cy="18" r={r} fill="none" stroke="var(--rule)" strokeWidth="3" />
        <circle cx="18" cy="18" r={r} fill="none" stroke={frac < 0.25 ? "var(--danger)" : "var(--ink)"} strokeWidth="3" strokeDasharray={c} strokeDashoffset={c * (1 - frac)} />
      </svg>
      <div className="text-xs leading-tight">
        <div className="num font-semibold">{days} day{days === 1 ? "" : "s"}</div>
        <div className="text-muted">left</div>
      </div>
    </div>
  );
}

export function OfferWallet({ offers, defaultFields }: { offers: WalletOffer[]; defaultFields: string[] }) {
  const [compare, setCompare] = useState<string[]>([]);
  const [sheet, setSheet] = useState<WalletOffer | null>(null);
  const open = offers.filter((o) => ["SENT", "SEEN"].includes(o.status));
  const past = offers.filter((o) => !["SENT", "SEEN"].includes(o.status));

  useEffect(() => {
    for (const o of open) if (o.status === "SENT") void markOfferSeen(o.id);
  }, [open]);

  const compared = offers.filter((o) => compare.includes(o.id));
  return (
    <div>
      {open.length === 0 ? (
        <div className="rounded-lg border border-dashed border-rule-strong px-6 py-10 text-center text-sm text-muted">Nothing open right now. When a college shortlists you or sends an offer, it lands here with its expiry date.</div>
      ) : (
        <div className="grid gap-4 md:grid-cols-2">
          {open.map((o) => (
            <article key={o.id} id={o.id} className="sw-lift flex flex-col rounded-lg border border-rule bg-paper">
              <div className="flex items-start justify-between gap-3 border-b border-rule px-4 py-3">
                <div>
                  <Tag tone={o.kind === "OFFER" ? "accent" : "info"}>{o.kind === "OFFER" ? "Offer" : "Shortlisted you"}</Tag>
                  <h3 className="mt-2 font-semibold leading-snug"><Link href={`/colleges/${o.institution.slug}`} className="hover:underline">{o.institution.name}</Link></h3>
                  <div className="text-xs text-muted">{o.institution.state}{o.institution.nirfRank ? ` · NIRF ${o.institution.nirfRank}` : ""}{o.institution.josaaType ? ` · ${o.institution.josaaType}` : ""}</div>
                </div>
                <ExpiryRing createdAt={o.createdAt} expiresAt={o.expiresAt} />
              </div>
              {o.kind !== "OFFER" ? <p className="border-b border-rule bg-wash px-4 py-2 text-sm font-medium">This college would like to know more about you.</p> : null}
              <dl className={cn("grid grid-cols-3 divide-x divide-rule border-b border-rule text-sm", o.kind !== "OFFER" && "hidden")}>
                <div className="px-4 py-2.5"><dt className="text-xs text-muted">Programme</dt><dd className="mt-0.5 font-medium leading-snug">{o.programme?.branch ?? "Open"}</dd></div>
                <div className="px-4 py-2.5"><dt className="text-xs text-muted">Scholarship / yr</dt><dd className="num mt-0.5 font-medium">{o.scholarshipInr ? fmtInr(o.scholarshipInr) : "—"}</dd></div>
                <div className="px-4 py-2.5"><dt className="text-xs text-muted">Net fee / yr</dt><dd className="num mt-0.5 font-medium">{fmtInr(o.netFeeInr)}</dd></div>
              </dl>
              <p className="flex-1 px-4 py-3 text-sm leading-relaxed text-ink-2">{o.message}</p>
              <div className="flex items-center justify-between gap-2 border-t border-rule px-4 py-3">
                <label className="flex items-center gap-2 text-xs text-muted">
                  <input type="checkbox" className="accent-[var(--brand)]" checked={compare.includes(o.id)} onChange={(e) => setCompare((c) => (e.target.checked ? [...c, o.id].slice(-3) : c.filter((x) => x !== o.id)))} />
                  Compare
                </label>
                <div className="flex gap-2">
                  <DeclineButton id={o.id} />
                  <Button size="sm" onClick={() => setSheet(o)}>{o.kind === "OFFER" ? "Accept and share" : "Yes, share my details"}</Button>
                </div>
              </div>
              <div className="flex flex-wrap items-start justify-between gap-2 px-4 pb-3">
                <div><Prov kind="college" /> <span className="ml-1 text-[11px] text-subtle">Fees and scholarship as stated by the college. Confirm in their admission letter.</span></div>
                <ReportCollege institutionId={o.institution.id} offerId={o.id} collegeName={o.institution.name} />
              </div>
            </article>
          ))}
        </div>
      )}

      {compared.length >= 2 ? (
        <div className="mt-6 overflow-x-auto rounded-lg border border-rule bg-paper">
          <table className="w-full text-sm">
            <thead><tr className="bg-wash text-left text-xs text-muted"><th className="px-4 py-2 font-medium">Side by side</th>{compared.map((o) => <th key={o.id} className="px-4 py-2 font-medium">{o.institution.name}</th>)}</tr></thead>
            <tbody>
              {([
                ["Programme", (o: WalletOffer) => o.programme?.branch ?? "Open"],
                ["NIRF 2025", (o: WalletOffer) => o.institution.nirfRank ?? "Not ranked"],
                ["Scholarship / yr", (o: WalletOffer) => fmtInr(o.scholarshipInr)],
                ["Net fee / yr", (o: WalletOffer) => fmtInr(o.netFeeInr)],
                ["JoSAA closing 2024", (o: WalletOffer) => (o.programme?.lastClosing ? o.programme.lastClosing.toLocaleString("en-IN") : "—")],
                ["Expires", (o: WalletOffer) => fmtDate(o.expiresAt)],
              ] as const).map(([label, fn]) => (
                <tr key={label} className="border-t border-rule"><td className="px-4 py-2.5 text-muted">{label}</td>{compared.map((o) => <td key={o.id} className="num px-4 py-2.5">{String(fn(o))}</td>)}</tr>
              ))}
            </tbody>
          </table>
        </div>
      ) : null}

      {past.length ? (
        <div className="mt-10">
          <h2 className="mb-3 text-sm font-semibold">Earlier offers</h2>
          <ul className="divide-y divide-rule rounded-lg border border-rule bg-paper text-sm">
            {past.map((o) => (
              <li key={o.id} className="flex flex-wrap items-center justify-between gap-2 px-4 py-2.5">
                <span>{o.institution.name} <span className="text-muted">· {o.programme?.branch ?? "Open"}</span></span>
                <Tag tone={o.status === "ACCEPTED" ? "safe" : o.status === "DECLINED" ? "neutral" : "neutral"}>{o.status.toLowerCase()}</Tag>
              </li>
            ))}
          </ul>
        </div>
      ) : null}

      {sheet ? <ShareSheet offer={sheet} defaultFields={defaultFields} onClose={() => setSheet(null)} /> : null}
    </div>
  );
}

function DeclineButton({ id }: { id: string }) {
  const [pending, start] = useTransition();
  return (
    <Button size="sm" variant="secondary" disabled={pending} onClick={() => start(async () => { await respondToOffer({ offerId: id, accept: false, fields: [], days: 14 }); })}>
      Decline
    </Button>
  );
}

function ShareSheet({ offer, defaultFields, onClose }: { offer: WalletOffer; defaultFields: string[]; onClose: () => void }) {
  const [fields, setFields] = useState<string[]>(defaultFields.length ? defaultFields : ["name", "email"]);
  const [days, setDays] = useState<7 | 14 | 30>(14);
  const [pending, start] = useTransition();
  const [done, setDone] = useState<string | null>(null);
  const [error, setError] = useState<string | null>(null);
  const names = FIELDS.filter(([k]) => fields.includes(k)).map(([, l]) => l.toLowerCase());
  const sentence = names.length ? `${offer.institution.name} will be able to see your ${names.length > 1 ? names.slice(0, -1).join(", ") + " and " + names.at(-1) : names[0]} for ${days} days, after they spend one credit to open them.` : "Choose at least one detail.";

  return (
    <div className="fixed inset-0 z-50 flex items-end justify-center bg-ink/40 md:items-center" role="dialog" aria-modal>
      <div className="w-full max-w-lg rounded-t-lg border border-rule-strong bg-paper md:rounded-lg">
        <div className="flex items-center justify-between border-b border-rule px-5 py-3">
          <h2 className="font-semibold">{done ? "Consent receipt" : "Accept and choose what to share"}</h2>
          <button onClick={onClose} className="text-sm text-muted hover:text-ink">Close</button>
        </div>
        {done ? (
          <div className="px-5 py-5 text-sm">
            <div className="rounded-md border border-rule bg-wash p-4 font-mono text-xs leading-relaxed">
              <div>Receipt {done}</div>
              <div>To: {offer.institution.name}</div>
              <div>Shared: {names.join(", ")}</div>
              <div>Valid: {days} days, until withdrawn</div>
            </div>
            <p className="mt-3 text-muted">We will tell you the moment the college opens your details. You can withdraw from “Who has my details” at any time.</p>
            <Button className="mt-4" onClick={() => location.reload()}>Done</Button>
          </div>
        ) : (
          <div className="px-5 py-5">
            <div className="space-y-2.5">
              {FIELDS.map(([k, l]) => (
                <Checkbox key={k} label={l} checked={fields.includes(k)} onChange={(e) => setFields((f) => (e.target.checked ? [...f, k] : f.filter((x) => x !== k)))} />
              ))}
            </div>
            <div className="mt-5">
              <div className="mb-2 text-[13px] font-medium">For how long</div>
              <div className="flex gap-2">
                {([7, 14, 30] as const).map((d) => (
                  <button key={d} onClick={() => setDays(d)} className={cn("h-9 rounded-md border px-4 text-sm", days === d ? "border-brand bg-brand text-white" : "border-rule-strong")}>{d} days</button>
                ))}
              </div>
            </div>
            <p className="mt-5 rounded-md bg-accent-wash px-3 py-2.5 text-sm text-ink-2">{sentence}</p>
            {error ? <p className="mt-3 text-sm text-danger">{error}</p> : null}
            <div className="mt-5 flex justify-end gap-2">
              <Button variant="secondary" onClick={onClose}>Cancel</Button>
              <Button
                disabled={pending || !fields.length}
                onClick={() =>
                  start(async () => {
                    const r = await respondToOffer({ offerId: offer.id, accept: true, fields, days });
                    if (r.ok) setDone(r.receipt ?? "issued");
                    else setError(r.error);
                  })
                }
              >
                {pending ? "Saving…" : "Accept and share"}
              </Button>
            </div>
          </div>
        )}
      </div>
    </div>
  );
}
