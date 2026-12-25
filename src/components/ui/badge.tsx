import { cva, type VariantProps } from "class-variance-authority";
import type { HTMLAttributes } from "react";
import { cn } from "@/lib/utils.ts";

const badgeVariants = cva(
  "inline-flex items-center gap-1.5 rounded-full px-2.5 py-0.5 text-xs font-medium tracking-[0.01em] transition-colors",
  {
    variants: {
      variant: {
        default: "bg-info-bg text-info-fg",
        neutral: "bg-muted text-ink-muted",
        success: "bg-ok-bg text-ok-fg",
        warning: "bg-warn-bg text-warn-fg",
        danger: "bg-err-bg text-err-fg",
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
