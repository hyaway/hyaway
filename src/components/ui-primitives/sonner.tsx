// Copyright 2026 hyAway contributors
// SPDX-License-Identifier: Apache-2.0

import { Toaster as Sonner } from "sonner";
import {
  IconAlertOctagon,
  IconAlertTriangle,
  IconCircleCheck,
  IconInfoCircle,
  IconLoader,
} from "@tabler/icons-react";
import { useActiveTheme } from "@/stores/theme-store";
import { cn } from "@/lib/utils";
import { buttonVariants } from "./button";
import type { ToasterProps } from "sonner";

const Toaster = ({
  className,
  style,
  icons,
  toastOptions,
  ...props
}: ToasterProps) => {
  const theme = useActiveTheme();

  return (
    <Sonner
      theme={theme}
      className={cn("toaster group", className)}
      icons={{
        success: <IconCircleCheck />,
        info: <IconInfoCircle />,
        warning: <IconAlertTriangle />,
        error: <IconAlertOctagon />,
        loading: (
          <IconLoader className="animate-spin motion-reduce:animate-none" />
        ),
        ...icons,
      }}
      style={{
        fontFamily: "var(--font-sans)",
        "--normal-bg": "var(--popover)",
        "--normal-text": "var(--popover-foreground)",
        "--normal-border": "transparent",
        "--normal-bg-hover": "var(--muted)",
        "--normal-border-hover": "transparent",
        ...style,
      }}
      toastOptions={{
        unstyled: true,
        ...toastOptions,
        classNames: {
          // Sonner keeps positioning and motion in unstyled mode, but not stack content visibility.
          toast:
            "cn-toast flex w-(--width) flex-wrap items-center gap-3 rounded-2xl border border-border bg-popover px-[calc(var(--toast-py)+(1lh-1cap)/2)] py-(--toast-py) text-sm/5 text-popover-foreground shadow-2xl [--toast-icon-size:--spacing(6)] [--toast-py:--spacing(4)] has-data-[close-button]:pe-14 has-data-[icon]:ps-[calc(var(--toast-py)+(1lh-var(--toast-icon-size))/2+var(--toast-icon-size)+--spacing(3))] focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-focus-ring data-[expanded=false]:data-[front=false]:*:opacity-0",
          icon: "absolute start-[calc(var(--toast-py)+(1lh-var(--toast-icon-size))/2)] top-(--toast-py) my-[calc((1lh-var(--toast-icon-size))/2)] flex size-(--toast-icon-size) items-center justify-center text-current [&_svg]:size-full",
          content: "flex w-full min-w-0 flex-col gap-1",
          title: "font-medium",
          // Sonner's dark description color is not scoped to styled toasts.
          description: "text-sm/5 text-muted-foreground!",
          actionButton: cn(
            buttonVariants({ size: "sm" }),
            "h-auto min-h-9 max-w-full py-2 whitespace-normal",
          ),
          cancelButton: cn(
            buttonVariants({ variant: "secondary", size: "sm" }),
            "h-auto min-h-9 max-w-full py-2 whitespace-normal",
          ),
          closeButton: cn(
            buttonVariants({ variant: "ghost", size: "icon-sm" }),
            "bg-popover text-popover-foreground absolute inset-e-2 top-2",
          ),
          ...toastOptions?.classNames,
        },
      }}
      {...props}
    />
  );
};

export { Toaster };
