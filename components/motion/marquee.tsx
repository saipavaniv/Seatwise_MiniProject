import type { ReactNode } from "react";

/** A slow, pausable ticker. Content is duplicated so the loop is seamless. */
export function Marquee({ items }: { items: ReactNode[] }) {
  return (
    <div className="marquee overflow-hidden [mask-image:linear-gradient(90deg,transparent,#000_6%,#000_94%,transparent)]">
      <div className="marquee-track">
        {[0, 1].map((copy) => (
          <div key={copy} className="flex shrink-0 items-center" aria-hidden={copy === 1}>
            {items.map((it, k) => (
              <div key={k} className="flex items-center whitespace-nowrap px-6">
                {it}
                <span className="ml-12 size-1.5 rotate-45 bg-accent" aria-hidden />
              </div>
            ))}
          </div>
        ))}
      </div>
    </div>
  );
}
