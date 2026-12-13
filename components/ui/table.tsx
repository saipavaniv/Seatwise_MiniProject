import type { ComponentProps } from "react";

import { cn } from "@/lib/utils";

export function Table({ className, ...p }: ComponentProps<"table">) {
  return (
    <div className="overflow-x-auto">
      <table className={cn("w-full border-collapse text-sm", className)} {...p} />
    </div>
  );
}
export function Th({ className, ...p }: ComponentProps<"th">) {
  return <th className={cn("border-b border-rule bg-wash px-3 py-2 text-left text-xs font-medium text-muted whitespace-nowrap", className)} {...p} />;
}
export function Td({ className, ...p }: ComponentProps<"td">) {
  return <td className={cn("border-b border-rule px-3 py-2.5 align-top", className)} {...p} />;
}
