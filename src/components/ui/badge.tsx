import { cva, type VariantProps } from "class-variance-authority";
import type { HTMLAttributes } from "react";
import { cn } from "@/lib/utils.ts";

const badgeVariants = cva(
  "inline-flex items-center gap-1.5 rounded-full border px-2.5 py-0.5 text-xs font-medium tracking-[0.01em] transition-colors",
  {
    variants: {
      variant: {
        default: "border-info-border/35 bg-info-bg text-info-fg",
        neutral: "border-line bg-muted/80 text-ink-muted",
        success: "border-ok-border/40 bg-ok-bg text-ok-fg",
        warning: "border-warn-border/40 bg-warn-bg text-warn-fg",
        danger: "border-err-border/40 bg-err-bg text-err-fg",
      },
    },
    defaultVariants: {
      variant: "default",
    },
  },
);

export interface BadgeProps
  extends HTMLAttributes<HTMLSpanElement>,
    VariantProps<typeof badgeVariants> {}

export function Badge({ className, variant, ...props }: BadgeProps) {
  return <span className={cn(badgeVariants({ variant }), className)} {...props} />;
}
