"use client";

import Link from "next/link";
import { usePathname } from "next/navigation";

import { cn } from "@/lib/utils";

export type NavItem = { href: string; label: string; count?: number; group?: string };

export function NavLinks({ items }: { items: NavItem[] }) {
  const path = usePathname();
  return (
    <nav className="space-y-0.5 text-sm">
      {items.map((i, idx) => {
        const active = path === i.href || (i.href.split("/").length > 2 && path.startsWith(i.href));
        const header = i.group && i.group !== items[idx - 1]?.group ? i.group : null;
        return (
          <div key={i.href}>
            {header ? <div className="mt-6 mb-1.5 px-3 font-mono text-[10.5px] uppercase tracking-[0.1em] text-cream/40">{header}</div> : null}
            <Link href={i.href} className={cn("relative flex items-center justify-between rounded-md px-3 py-2 transition-colors", active ? "bg-white/10 font-medium text-white before:absolute before:inset-y-1.5 before:left-0 before:w-[3px] before:rounded-full before:bg-accent" : "text-cream/70 hover:bg-white/5 hover:text-white")}>
              {i.label}
              {i.count ? <span className="num rounded-sm bg-accent px-1.5 text-[11px] font-semibold text-ink">{i.count}</span> : null}
            </Link>
          </div>
        );
      })}
    </nav>
  );
}
