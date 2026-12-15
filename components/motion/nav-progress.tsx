"use client";

import { usePathname, useSearchParams } from "next/navigation";
import { useEffect, useRef, useState } from "react";

/**
 * A thin bar at the top that starts the instant someone clicks a link inside Seatwise and
 * finishes when the new page is on screen, so every click gets immediate feedback.
 */
export function NavProgress() {
  const pathname = usePathname();
  const search = useSearchParams();
  const [width, setWidth] = useState(0);
  const [visible, setVisible] = useState(false);
  const timers = useRef<number[]>([]);

  useEffect(() => {
    const clear = () => { timers.current.forEach((t) => window.clearTimeout(t)); timers.current = []; };
    const onClick = (e: MouseEvent) => {
      if (e.defaultPrevented || e.button !== 0 || e.metaKey || e.ctrlKey || e.shiftKey || e.altKey) return;
      const a = (e.target as HTMLElement | null)?.closest("a");
      if (!a || a.target === "_blank" || a.hasAttribute("download")) return;
      const url = new URL(a.href, location.href);
      if (url.origin !== location.origin) return;
      if (url.pathname === location.pathname && url.search === location.search) return;
      clear();
      setVisible(true);
      setWidth(12);
      timers.current.push(window.setTimeout(() => setWidth(55), 120), window.setTimeout(() => setWidth(80), 900), window.setTimeout(() => setWidth(92), 2500));
    };
    document.addEventListener("click", onClick, true);
    return () => { document.removeEventListener("click", onClick, true); clear(); };
  }, []);

  useEffect(() => {
    // Finish whenever the address changes.
    if (!visible) return;
    const done = window.setTimeout(() => setWidth(100), 0);
    const hide = window.setTimeout(() => { setVisible(false); setWidth(0); }, 350);
    return () => { window.clearTimeout(done); window.clearTimeout(hide); };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [pathname, search]);

  return <div className="sw-progress" style={{ width: `${width}%`, opacity: visible ? 1 : 0 }} aria-hidden />;
}
