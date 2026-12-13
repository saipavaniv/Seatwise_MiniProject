/** Score as an arc in brand wine over a marigold track; the arc draws in on load (CSS). */
export function ScoreRing({ value, size = 132 }: { value: number | null; size?: number }) {
  const r = 52;
  const c = 2 * Math.PI * r;
  const v = Math.max(0, Math.min(100, value ?? 0));
  return (
    <div className="relative" style={{ width: size, height: size }}>
      <svg viewBox="0 0 120 120" className="size-full -rotate-90">
        <circle cx="60" cy="60" r={r} fill="none" stroke="var(--accent-wash)" strokeWidth="10" />
        <circle cx="60" cy="60" r={r} fill="none" stroke="var(--brand)" strokeWidth="10" strokeLinecap="round" strokeDasharray={c}
          style={{ strokeDashoffset: c * (1 - v / 100), animation: "sw-ring 1.2s cubic-bezier(0.2,0.7,0.2,1) both", ["--ring-from" as string]: `${c}` }} />
      </svg>
      <div className="absolute inset-0 grid place-items-center text-center">
        <div>
          <div className="display text-[38px] font-medium leading-none">{value ?? "—"}</div>
          <div className="mt-1 font-mono text-[10px] uppercase tracking-wider text-muted">of 100</div>
        </div>
      </div>
    </div>
  );
}
