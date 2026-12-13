import { clsx, type ClassValue } from "clsx";
import { twMerge } from "tailwind-merge";

export const cn = (...inputs: ClassValue[]) => twMerge(clsx(inputs));

const inr = new Intl.NumberFormat("en-IN");
export const fmtInt = (n: number | null | undefined) => (n == null ? "—" : inr.format(Math.round(n)));
export const fmtInr = (n: number | null | undefined) => (n == null ? "—" : `₹${inr.format(Math.round(n))}`);
export function fmtLakh(n: number | null | undefined) {
  if (n == null) return "—";
  if (n >= 1e5) return `₹${(n / 1e5).toFixed(n % 1e5 === 0 ? 0 : 2)} L`;
  return fmtInr(n);
}
export const fmtPct = (p: number, digits = 0) => `${(p * 100).toFixed(digits)}%`;

const dtf = new Intl.DateTimeFormat("en-IN", { day: "numeric", month: "short", year: "numeric" });
const dttf = new Intl.DateTimeFormat("en-IN", { day: "numeric", month: "short", hour: "numeric", minute: "2-digit" });
export const fmtDate = (d: Date | string | null | undefined) => (d ? dtf.format(new Date(d)) : "—");
export const fmtDateTime = (d: Date | string | null | undefined) => (d ? dttf.format(new Date(d)) : "—");

export function titleCase(s: string) {
  // AISHE names arrive in ALL CAPS about a third of the time.
  if (s !== s.toUpperCase()) return s;
  const small = new Set(["of", "and", "for", "the", "in", "at", "&"]);
  return s
    .toLowerCase()
    .split(/(\s+|-|\(|\))/)
    .map((w, i) => (i > 0 && small.has(w) ? w : w.replace(/^([a-z])/, (c) => c.toUpperCase())))
    .join("")
    .replace(/\b(Iit|Nit|Iiit|Ism|Bhu|Pg|Ug|Ii|Iii|Iv|Llb|Mba|Bed|Med)\b/g, (w) => w.toUpperCase());
}

export function daysBetween(a: Date, b: Date) {
  return Math.round((b.getTime() - a.getTime()) / 86_400_000);
}

/** Time helpers for server components (keeps clock reads out of render bodies). */
export const nowMs = () => Date.now();
export const daysAgo = (n: number) => new Date(Date.now() - n * 86_400_000);

/** Every word must appear somewhere in the name (or city/district): "trichy nit" finds "National Institute of Technology Tiruchirappalli". */
export function nameSearch(q: string, fields: string[] = ["name"]) {
  const aliases: Record<string, string> = { iit: "indian institute of technology", nit: "national institute of technology", iiit: "indian institute of information technology", trichy: "tiruchirappalli", bombay: "bombay", madras: "madras" };
  const words = q.toLowerCase().split(/[\s,]+/).filter((w) => w.length > 1).slice(0, 6);
  return words.map((w) => {
    const terms = (aliases[w] ?? w).split(" ");
    return { AND: terms.map((t) => ({ OR: fields.map((f) => ({ [f]: { contains: t, mode: "insensitive" as const } })) })) };
  });
}
