import Link from "next/link";
import type { ComponentProps } from "react";

import { cn } from "@/lib/utils";

const styles = {
  primary: "bg-brand text-white hover:bg-brand-ink border border-brand shadow-[0_1px_0_rgba(255,255,255,0.15)_inset,0_1px_2px_rgba(92,20,33,0.25)]",
  secondary: "bg-paper text-ink border border-rule-strong hover:border-ink",
  dark: "bg-ink text-cream border border-ink hover:bg-ink-2",
  ghost: "text-ink hover:bg-wash border border-transparent",
  accent: "bg-accent text-ink border border-accent hover:brightness-95",
  danger: "bg-paper text-danger border border-rule-strong hover:border-danger",
} as const;
const sizes = { sm: "h-8 px-3 text-[13px]", md: "h-10 px-4 text-sm", lg: "h-12 px-5 text-[15px]" } as const;

type Variant = keyof typeof styles;
type Size = keyof typeof sizes;

export const buttonClass = (variant: Variant = "primary", size: Size = "md", className?: string) =>
  cn(
    "inline-flex items-center justify-center gap-2 rounded-md font-medium whitespace-nowrap transition-[color,background-color,border-color,transform,box-shadow] duration-150 active:scale-[0.97] active:translate-y-px disabled:opacity-50 disabled:pointer-events-none",
    styles[variant],
    sizes[size],
    className,
  );

export function Button({ variant, size, className, ...props }: ComponentProps<"button"> & { variant?: Variant; size?: Size }) {
  return <button className={buttonClass(variant, size, className)} {...props} />;
}

export function ButtonLink({ variant, size, className, ...props }: ComponentProps<typeof Link> & { variant?: Variant; size?: Size }) {
  return <Link className={buttonClass(variant, size, className)} {...props} />;
}
