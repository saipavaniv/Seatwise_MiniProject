import Link from "next/link";

import { BRAND } from "@/lib/brand";
import { cn } from "@/lib/utils";

/** Mark: a block of six seats, one taken. */
export function Mark({ className }: { className?: string }) {
  return (
    <svg viewBox="0 0 22 16" className={cn("h-4 w-[22px]", className)} aria-hidden>
      {[0, 1, 2].map((c) =>
        [0, 1].map((r) => (
          <rect key={`${c}${r}`} x={c * 8} y={r * 9} width="6" height="7" rx="1.2" fill={c === 2 && r === 0 ? "var(--accent)" : "var(--brand)"} />
        )),
      )}
    </svg>
  );
}

export function Logo({ href = "/", className }: { href?: string; className?: string }) {
  return (
    <Link href={href} className={cn("inline-flex items-center gap-2", className)} aria-label={`${BRAND.name} home`}>
      <Mark />
      <span className="display text-[20px] font-semibold">{BRAND.name}</span>
    </Link>
  );
}
