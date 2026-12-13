import Link from "next/link";

import { cn, fmtInt } from "@/lib/utils";

/**
 * India as a tile map: one equal tile per state, placed roughly where it sits on the map. Equal tiles keep small
 * states (Goa, Delhi, the North-East) easy to tap, which a true outline map does not.
 */
const TILES: [string, string, number, number][] = [
  ["JK", "Jammu and Kashmir", 2, 0], ["LA", "Ladakh", 3, 0],
  ["PB", "Punjab", 1, 1], ["HP", "Himachal Pradesh", 2, 1], ["UK", "Uttarakhand", 3, 1], ["SK", "Sikkim", 6, 1], ["AR", "Arunachal Pradesh", 8, 1],
  ["CH", "Chandigarh", 1, 2], ["HR", "Haryana", 2, 2], ["DL", "Delhi", 3, 2], ["UP", "Uttar Pradesh", 4, 2], ["BR", "Bihar", 5, 2], ["WB", "West Bengal", 6, 2], ["AS", "Assam", 7, 2], ["NL", "Nagaland", 8, 2],
  ["RJ", "Rajasthan", 1, 3], ["MP", "Madhya Pradesh", 2, 3], ["CG", "Chhattisgarh", 3, 3], ["JH", "Jharkhand", 4, 3], ["OD", "Odisha", 5, 3], ["ML", "Meghalaya", 7, 3], ["MN", "Manipur", 8, 3],
  ["GJ", "Gujarat", 1, 4], ["MH", "Maharashtra", 2, 4], ["TG", "Telangana", 3, 4], ["TR", "Tripura", 7, 4], ["MZ", "Mizoram", 8, 4],
  ["GA", "Goa", 1, 5], ["KA", "Karnataka", 2, 5], ["AP", "Andhra Pradesh", 3, 5],
  ["KL", "Kerala", 2, 6], ["TN", "Tamil Nadu", 3, 6], ["PY", "Puducherry", 4, 6],
];

export function StateMap({ counts, selected, href, label = "institutions" }: { counts: Record<string, number>; selected?: string | null; href: (state: string | null) => string; label?: string }) {
  const max = Math.max(1, ...Object.values(counts));
  return (
    <div>
      <div className="grid grid-cols-9 gap-1" role="list" aria-label="States of India">
        {TILES.map(([abbr, state, col, row]) => {
          const n = counts[state] ?? 0;
          const t = n ? 0.15 + 0.85 * Math.sqrt(n / max) : 0;
          const on = selected === state;
          return (
            <Link
              key={abbr}
              role="listitem"
              href={href(on ? null : state)}
              title={`${state}: ${fmtInt(n)} ${label}`}
              style={{ gridColumn: col + 1, gridRow: row + 1, ...(on ? {} : { backgroundColor: n ? `color-mix(in oklab, var(--brand) ${Math.round(t * 100)}%, var(--paper))` : undefined }) }}
              className={cn(
                "group relative flex aspect-square flex-col items-center justify-center rounded-md border text-center transition-transform hover:z-10 hover:scale-110",
                on ? "border-ink bg-ink text-white" : n ? "border-transparent" : "border-rule bg-wash text-subtle",
                !on && t > 0.55 ? "text-white" : !on ? "text-ink" : "",
              )}
            >
              <span className="text-[11px] font-semibold leading-none sm:text-xs">{abbr}</span>
              <span className="num mt-0.5 hidden text-[9px] leading-none opacity-80 sm:block">{n >= 1000 ? `${(n / 1000).toFixed(n >= 10000 ? 0 : 1)}k` : n}</span>
            </Link>
          );
        })}
      </div>
      <p className="mt-2 text-[11px] text-subtle">Darker = more {label}. Tap a state to filter; tap again to clear.</p>
    </div>
  );
}
