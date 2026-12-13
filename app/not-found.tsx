import Link from "next/link";

import { Logo } from "@/components/layout/logo";

export default function NotFound() {
  return (
    <div className="grid min-h-dvh place-items-center px-6">
      <div className="max-w-sm text-center">
        <Logo className="justify-center" />
        <h1 className="mt-8 display text-[28px] font-medium">Page not found</h1>
        <p className="mt-2 text-sm text-muted">The page may have moved. Try the college directory or rank check.</p>
        <div className="mt-6 flex justify-center gap-4 text-sm"><Link href="/colleges" className="link">Colleges</Link><Link href="/rank-check" className="link">Rank check</Link></div>
      </div>
    </div>
  );
}
