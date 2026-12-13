import Link from "next/link";

import { markNotificationsRead } from "@/app/actions/messages";
import { signOutAction } from "@/app/actions/auth";
import { db } from "@/lib/db";
import { fmtDateTime } from "@/lib/utils";

import { Logo } from "./logo";
import { NavLinks, type NavItem } from "./nav-links";

export async function AppShell({
  user, section, nav, children, banner,
}: { user: { id: string; name?: string | null; email?: string | null }; section: string; nav: NavItem[]; children: React.ReactNode; banner?: React.ReactNode }) {
  const notes = await db.notification.findMany({ where: { userId: user.id }, orderBy: { createdAt: "desc" }, take: 12 });
  const unread = notes.filter((n) => !n.readAt).length;
  return (
    <div className="min-h-dvh bg-cream">
      <header className="sticky top-0 z-30 border-b border-rule bg-paper">
        <div className="flex h-14 items-center gap-4 px-5">
          <Logo href="/" />
          <span className="h-5 w-px bg-rule" />
          <span className="truncate font-serif text-[15px] italic text-brand">{section}</span>
          <div className="ml-auto flex items-center gap-1">
            <details className="relative">
              <summary className="flex h-9 cursor-pointer list-none items-center gap-2 rounded-md px-3 text-sm hover:bg-wash">
                Notifications
                {unread ? <span className="num rounded-full bg-brand px-1.5 text-[11px] font-semibold text-white">{unread}</span> : null}
              </summary>
              <div className="absolute right-0 mt-1 w-[360px] rounded-lg border border-rule-strong bg-paper shadow-[0_8px_24px_rgba(17,20,24,0.08)]">
                <div className="flex items-center justify-between border-b border-rule px-4 py-2.5">
                  <span className="text-sm font-semibold">Notifications</span>
                  {unread ? (
                    <form action={markNotificationsRead}>
                      <button className="text-xs text-muted hover:text-ink">Mark all read</button>
                    </form>
                  ) : null}
                </div>
                <ul className="max-h-[420px] overflow-y-auto">
                  {notes.length === 0 ? <li className="px-4 py-6 text-center text-sm text-muted">Nothing yet.</li> : null}
                  {notes.map((n) => (
                    <li key={n.id} className="border-b border-rule last:border-0">
                      <Link href={n.href ?? "#"} className="block px-4 py-3 hover:bg-wash">
                        <div className="flex items-start gap-2">
                          {!n.readAt ? <span className="mt-1.5 size-1.5 shrink-0 rounded-full bg-brand" /> : <span className="mt-1.5 size-1.5 shrink-0" />}
                          <div>
                            <div className="text-sm font-medium leading-snug">{n.title}</div>
                            <div className="mt-0.5 text-xs text-muted leading-relaxed">{n.body}</div>
                            <div className="mt-1 font-mono text-[10px] text-subtle">{fmtDateTime(n.createdAt)}</div>
                          </div>
                        </div>
                      </Link>
                    </li>
                  ))}
                </ul>
              </div>
            </details>
            <details className="relative">
              <summary className="flex h-9 cursor-pointer list-none items-center gap-2 rounded-md px-3 text-sm hover:bg-wash">
                <span className="grid size-6 place-items-center rounded-full bg-brand text-[11px] font-semibold text-white">{(user.name ?? user.email ?? "?").slice(0, 1).toUpperCase()}</span>
                <span className="hidden max-w-[160px] truncate md:inline">{user.name ?? user.email}</span>
              </summary>
              <div className="absolute right-0 mt-1 w-56 rounded-lg border border-rule-strong bg-paper p-1 shadow-[0_8px_24px_rgba(17,20,24,0.08)]">
                <div className="truncate px-3 py-2 text-xs text-muted">{user.email}</div>
                <form action={signOutAction}>
                  <button className="w-full rounded-md px-3 py-2 text-left text-sm hover:bg-wash">Sign out</button>
                </form>
              </div>
            </details>
          </div>
        </div>
        <nav className="flex gap-4 overflow-x-auto border-t border-rule px-5 py-2 text-[13px] md:hidden">
          {nav.map((n) => (
            <Link key={n.href} href={n.href} className="whitespace-nowrap text-ink-2">{n.label}{n.count ? ` (${n.count})` : ""}</Link>
          ))}
        </nav>
      </header>
      <div className="flex min-h-[calc(100dvh-56px)]">
        <aside className="hidden w-60 shrink-0 bg-night md:block">
          <div className="sticky top-14 px-3 py-6">
            <NavLinks items={nav} />
            <div className="mt-10 border-t border-white/10 px-3 pt-4 font-mono text-[10.5px] leading-relaxed text-cream/35">Data: AISHE · NIRF · JoSAA<br />Every figure labelled by source.</div>
          </div>
        </aside>
        <main className="min-w-0 flex-1 px-5 py-7 md:px-8">
          <div className="mx-auto max-w-[1180px]">
            {banner}
            {children}
          </div>
        </main>
      </div>
    </div>
  );
}
