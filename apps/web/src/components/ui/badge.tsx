import * as React from "react";
import { cn } from "@/lib/utils";

const badgeVariants = {
  default:
    "border-transparent bg-primary text-primary-foreground shadow-sm hover:bg-primary/80",
  secondary:
    "border-transparent bg-secondary text-secondary-foreground hover:bg-secondary/80",
  destructive:
    "border-transparent bg-destructive text-destructive-foreground shadow-sm hover:bg-destructive/80",
  outline: "text-foreground border-border",
  success:
    "border-transparent bg-emerald-600 text-white shadow-sm hover:bg-emerald-600/80",
  warning:
    "border-transparent bg-amber-500 text-white shadow-sm hover:bg-amber-500/80",
} as const;

type BadgeVariant = keyof typeof badgeVariants;

export interface BadgeProps extends React.HTMLAttributes<HTMLDivElement> {
  variant?: BadgeVariant;
}

function Badge({ className, variant = "default", ...props }: BadgeProps) {
  return (
    <div
      className={cn(
        "inline-flex items-center rounded-full border px-2.5 py-0.5 text-xs font-semibold transition-colors",
        "focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring focus-visible:ring-offset-2 focus-visible:ring-offset-background",
        badgeVariants[variant],
        className,
      )}
      {...props}
    />
  );
}

export { Badge };
