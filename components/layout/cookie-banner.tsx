"use client";

import Link from "next/link";
import { useEffect, useState } from "react";

import { Checkbox } from "@/components/ui/field";

export function CookieBanner() {
  const [open, setOpen] = useState(false);
  const [detail, setDetail] = useState(false);
  const [personalise, setPersonalise] = useState(true);
  const [analytics, setAnalytics] = useState(false);

  useEffect(() => {
    const has = /(?:^|; )sw_consent=/.test(document.cookie);
    const t = setTimeout(() => setOpen(!has), 0);
    const reopen = () => {
      setDetail(true);
      setOpen(true);
    };
    window.addEventListener("sw:cookie-settings", reopen);
    return () => {
      clearTimeout(t);
      window.removeEventListener("sw:cookie-settings", reopen);
    };
  }, []);

  async function save(p: boolean, a: boolean) {
    await fetch("/api/consent", { method: "POST", headers: { "content-type": "application/json" }, body: JSON.stringify({ personalise: p, analytics: a }) });
    setOpen(false);
  }

  if (!open) return null;
  return (
    <div role="dialog" aria-label="Cookie choices" className="rise fixed inset-x-3 bottom-3 z-50 rounded-xl border border-rule-strong bg-paper shadow-[0_20px_50px_-20px_rgba(38,29,25,0.45)] md:inset-x-auto md:right-5 md:bottom-5 md:max-w-3xl">
      <div className="flex flex-col gap-4 px-5 py-4 md:flex-row md:items-center">
        <div className="flex-1 text-sm text-ink-2 leading-relaxed">
          <span className="font-semibold text-ink">Cookies on Seatwise.</span> With your permission we keep one first-party cookie that remembers which
          colleges and courses you look at, so we can suggest better matches. No advertising cookies, nothing shared with third parties.{" "}
          <Link href="/privacy#cookies" className="link">How it works</Link>
          {detail ? (
            <div className="mt-3 grid gap-3 md:grid-cols-3">
              <Checkbox label="Essential" hint="Sign-in and security. Always on." checked disabled readOnly />
              <Checkbox label="Personalisation" hint="Interest scores from pages you view. Off for under-18s without a guardian." checked={personalise} onChange={(e) => setPersonalise(e.target.checked)} />
              <Checkbox label="Product analytics" hint="Aggregated page counts to improve the product." checked={analytics} onChange={(e) => setAnalytics(e.target.checked)} />
            </div>
          ) : null}
        </div>
        <div className="flex shrink-0 gap-2">
          {detail ? (
            <button className="h-9 rounded-md bg-brand px-4 text-sm font-medium text-white" onClick={() => save(personalise, analytics)}>Save choices</button>
          ) : (
            <>
              <button className="h-9 rounded-md border border-rule-strong px-3 text-sm" onClick={() => setDetail(true)}>Choose</button>
              <button className="h-9 rounded-md border border-rule-strong px-3 text-sm" onClick={() => save(false, false)}>Essential only</button>
              <button className="h-9 rounded-md bg-brand px-4 text-sm font-medium text-white" onClick={() => save(true, true)}>Allow all</button>
            </>
          )}
        </div>
      </div>
    </div>
  );
}
