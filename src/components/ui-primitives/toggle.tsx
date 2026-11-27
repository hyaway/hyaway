// Copyright 2026 hyAway contributors
// SPDX-License-Identifier: Apache-2.0

import { Toggle as TogglePrimitive } from "@base-ui/react/toggle";
import { cva } from "class-variance-authority";
import { cn } from "@/lib/utils";
import type { VariantProps } from "class-variance-authority";

const toggleVariants = cva(
  "hover:text-foreground focus-visible:border-ring focus-visible:ring-ring/50 aria-invalid:ring-destructive/20 dark:aria-invalid:ring-destructive/40 aria-invalid:border-destructive group/toggle hover:bg-muted inline-flex items-center justify-center gap-1.5 rounded-4xl text-sm font-medium whitespace-nowrap transition-colors outline-none focus-visible:ring-[3px] disabled:pointer-events-none disabled:opacity-50 [&_svg]:pointer-events-none [&_svg]:shrink-0 [&_svg:not([class*='size-'])]:size-6",
  {
    variants: {
      variant: {
        default:
          "aria-pressed:bg-primary aria-pressed:text-primary-foreground bg-transparent",
        outline:
          "border-input hover:bg-muted aria-pressed:bg-primary aria-pressed:text-primary-foreground border bg-transparent",
        muted:
          "aria-pressed:bg-muted aria-pressed:text-foreground bg-transparent",
        "outline-muted":
          "border-border hover:border-ring/50 hover:bg-accent/50 aria-pressed:bg-muted aria-pressed:text-foreground border bg-transparent",
      },
      size: {
        default: "h-11 min-w-11 rounded-[min(var(--radius-2xl),12px)] px-3",
        sm: "h-9 min-w-9 px-2.5 [&_svg:not([class*='size-'])]:size-5",
        lg: "h-12 min-w-12 px-3",
      },
    },
    defaultVariants: {
      variant: "default",
      size: "default",
    },
  },
);

function Toggle({
  className,
  variant = "default",
  size = "default",
  ...props
}: TogglePrimitive.Props & VariantProps<typeof toggleVariants>) {
  return (
    <TogglePrimitive
      data-slot="toggle"
      className={cn(toggleVariants({ variant, size, className }))}
      {...props}
    />
  );
}

export { Toggle, toggleVariants };
