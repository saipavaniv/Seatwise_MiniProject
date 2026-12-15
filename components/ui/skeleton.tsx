import { cn } from "@/lib/utils";

export function Skeleton({ className }: { className?: string }) {
  return <div className={cn("sw-skel", className)} aria-hidden />;
}

/** Shown the moment a link is clicked, while the server prepares the real page. */
export function PageSkeleton({ variant = "cards" }: { variant?: "cards" | "table" }) {
  return (
    <div className="space-y-6" role="status" aria-label="Loading">
      <div className="space-y-3">
        <Skeleton className="h-3 w-28" />
        <Skeleton className="h-8 w-80 max-w-full" />
        <Skeleton className="h-4 w-[32rem] max-w-full" />
      </div>
      {variant === "cards" ? (
        <>
          <div className="grid grid-cols-2 gap-3 md:grid-cols-4">{[0, 1, 2, 3].map((i) => <Skeleton key={i} className="h-24" />)}</div>
          <div className="grid gap-4 md:grid-cols-2">{[0, 1].map((i) => <Skeleton key={i} className="h-56" />)}</div>
        </>
      ) : (
        <div className="space-y-2">{[0, 1, 2, 3, 4, 5, 6].map((i) => <Skeleton key={i} className="h-12" />)}</div>
      )}
      <span className="sr-only">Loading…</span>
    </div>
  );
}
