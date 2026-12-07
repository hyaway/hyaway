// Copyright 2026 hyAway contributors
// SPDX-License-Identifier: Apache-2.0

import { cva } from "class-variance-authority";
import { createContext, forwardRef, useContext, useId } from "react";
import { Badge } from "@/components/ui-primitives/badge";
import { Button } from "@/components/ui-primitives/button";
import { Kbd } from "@/components/ui-primitives/kbd";
import { Spinner } from "@/components/ui-primitives/spinner";
import {
  Tooltip,
  TooltipContent,
  TooltipTrigger,
} from "@/components/ui-primitives/tooltip";
import { cn } from "@/lib/utils";
import type { ReactElement, ReactNode } from "react";

/**
 * Max buttons configuration for responsive behavior.
 * - 4: Default, labels at @xl
 * - 5: Labels at @2xl
 * - 6: Labels at @3xl, tighter mobile padding, extra tight under 250px
 * - 7: Labels at @4xl, tightest mobile padding, extra tight under 280px
 */
export type BottomNavButtonMaxButtons = 4 | 5 | 6 | 7;

/**
 * Context for setting maxButtons for all BottomNavButton descendants.
 */
const BottomNavButtonContext = createContext<BottomNavButtonMaxButtons>(4);

/**
 * Provider to configure all BottomNavButton descendants based on button count.
 * @example
 * <BottomNavButtonProvider maxButtons={6}>
 *   <BottomNavButton label="Action" icon={...} />
 * </BottomNavButtonProvider>
 */
export function BottomNavButtonProvider({
  maxButtons,
  children,
}: {
  maxButtons: BottomNavButtonMaxButtons;
  children: ReactNode;
}) {
  return (
    <BottomNavButtonContext.Provider value={maxButtons}>
      {children}
    </BottomNavButtonContext.Provider>
  );
}

/**
 * Button layout variants based on maxButtons.
 * Controls when to switch from vertical (mobile) to horizontal (desktop) layout.
 */
const bottomNavButtonVariants = cva(
  [
    "h-full flex-col items-center justify-center gap-0.5 border-none",
    "focus-visible:inset-ring-focus-ring focus-visible:ring-0 focus-visible:inset-ring-2",
    "short:gap-0",
    "transition-[gap,padding] duration-200",
  ],
  {
    variants: {
      maxButtons: {
        // 4 buttons: default behavior, labels at @xl
        4: [
          "short:px-3 px-3 max-[150px]:px-0",
          "@xl:flex-row @xl:gap-1.5 @xl:px-4",
          "short:@xl:flex-row short:@xl:gap-1.5 short:@xl:px-4",
        ],
        // 5 buttons: labels at @2xl
        5: [
          "short:px-2.5 px-2.5 max-[200px]:px-0",
          "@2xl:flex-row @2xl:gap-1.5 @2xl:px-4",
          "short:@2xl:flex-row short:@2xl:gap-1.5 short:@2xl:px-4",
        ],
        // 6 buttons: labels at @3xl, tighter mobile padding, extra tight under 250px
        6: [
          "short:px-2 px-2 max-[250px]:px-0",
          "@3xl:flex-row @3xl:gap-1.5 @3xl:px-4",
          "short:@3xl:flex-row short:@3xl:gap-1.5 short:@3xl:px-4",
        ],
        // 7 buttons: labels at @4xl, tightest mobile padding, extra tight under 300px
        7: [
          "short:px-1.5 px-1.5 max-[300px]:px-0",
          "@4xl:flex-row @4xl:gap-1.5 @4xl:px-4",
          "short:@4xl:flex-row short:@4xl:gap-1.5 short:@4xl:px-4",
        ],
      },
      intent: {
        default: "",
        destructive: "text-destructive hover:text-destructive",
      },
    },
    defaultVariants: {
      maxButtons: 4,
      intent: "default",
    },
  },
);

/**
 * Label visibility variants based on maxButtons.
 * Controls when labels become visible and truncation behavior.
 */
const labelVariants = cva(["text-xs"], {
  variants: {
    maxButtons: {
      // 4: show labels, hide in short mode until @xl
      4: "short:sr-only short:@xl:not-sr-only max-[250px]:sr-only @xl:text-sm",
      // 5: show labels, hide in short mode until @2xl
      5: "short:sr-only short:@2xl:not-sr-only max-[300px]:sr-only @2xl:text-sm",
      // 6: show labels, hide at narrow widths, desktop at @3xl
      6: "short:sr-only short:@3xl:not-sr-only max-[360px]:sr-only @3xl:text-sm",
      // 7: show labels, hide at narrow widths, desktop at @4xl
      7: "short:sr-only short:@4xl:not-sr-only max-[400px]:sr-only @4xl:text-sm",
    },
    truncateLabel: {
      true: "",
      false: "",
    },
  },
  compoundVariants: [
    {
      maxButtons: 4,
      truncateLabel: true,
      className:
        "short:@xl:max-w-[4ch] short:@xl:overflow-hidden short:@xl:whitespace-nowrap short:@xl:text-clip max-w-[4ch] overflow-hidden text-clip whitespace-nowrap",
    },
    {
      maxButtons: 5,
      truncateLabel: true,
      className:
        "short:@2xl:max-w-[4ch] short:@2xl:overflow-hidden short:@2xl:whitespace-nowrap short:@2xl:text-clip max-w-[4ch] overflow-hidden text-clip whitespace-nowrap",
    },
    {
      maxButtons: 6,
      truncateLabel: true,
      className:
        "short:@3xl:max-w-[4ch] short:@3xl:overflow-hidden short:@3xl:whitespace-nowrap short:@3xl:text-clip max-w-[4ch] overflow-hidden text-clip whitespace-nowrap",
    },
    {
      maxButtons: 7,
      truncateLabel: true,
      className:
        "short:@4xl:max-w-[4ch] short:@4xl:overflow-hidden short:@4xl:whitespace-nowrap short:@4xl:text-clip max-w-[4ch] overflow-hidden text-clip whitespace-nowrap",
    },
  ],
  defaultVariants: {
    maxButtons: 4,
    truncateLabel: false,
  },
});

/**
 * Kbd visibility variants based on maxButtons.
 * Hidden by default, shown at breakpoint.
 */
const kbdVariants = cva(["hidden"], {
  variants: {
    maxButtons: {
      4: "short:@xl:inline-flex @xl:inline-flex",
      5: "short:@2xl:inline-flex @2xl:inline-flex",
      6: "short:@3xl:inline-flex @3xl:inline-flex",
      7: "short:@4xl:inline-flex @4xl:inline-flex",
    },
  },
  defaultVariants: {
    maxButtons: 4,
  },
});

/**
 * Flex layout for label + kbd based on maxButtons.
 */
const labelFlexVariants = cva(["flex flex-col items-center gap-0.5"], {
  variants: {
    maxButtons: {
      4: "short:@xl:flex-row short:@xl:gap-1.5 @xl:flex-row @xl:gap-1.5",
      5: "short:@2xl:flex-row short:@2xl:gap-1.5 @2xl:flex-row @2xl:gap-1.5",
      6: "short:@3xl:flex-row short:@3xl:gap-1.5 @3xl:flex-row @3xl:gap-1.5",
      7: "short:@4xl:flex-row short:@4xl:gap-1.5 @4xl:flex-row @4xl:gap-1.5",
    },
  },
  defaultVariants: {
    maxButtons: 4,
  },
});

interface BottomNavButtonProps {
  /** The label for the button */
  label: string;
  /** Accessible description for extra context beyond the visible label */
  ariaDescription?: string;
  /** Icon content to display */
  icon?: ReactNode;
  /**
   * Custom content to display instead of icon.
   * Use for non-icon displays like text/numbers.
   */
  customContent?: ReactNode;
  /** Click handler */
  onClick?: () => void;
  /** Pointer enter handler */
  onMouseEnter?: () => void;
  /** Focus handler */
  onFocus?: () => void;
  /** Context menu handler (right-click / long-press) */
  onContextMenu?: (e: React.MouseEvent) => void;
  /** Visual style variant */
  intent?: "default" | "destructive";
  /** Whether the button is in a loading state */
  isLoading?: boolean;
  /** Whether the button is disabled */
  disabled?: boolean;
  /** Optional className */
  className?: string;
  /** Custom render element (e.g., anchor tag for links) */
  render?: ReactElement;
  /** Data attribute for menu open state */
  "data-menu-open"?: boolean;
  /** Badge number to display on icon */
  badge?: number;
  /** Small decorative content anchored to the label */
  labelBadge?: ReactNode;
  /** Keyboard shortcut hint */
  kbd?: string;
  /** Truncate label at max characters */
  truncateLabel?: boolean;
  /** Tooltip text */
  title?: string;
}

export const BottomNavButton = forwardRef<
  HTMLButtonElement,
  BottomNavButtonProps
>(function BottomNavButtonMemo(
  {
    label,
    ariaDescription,
    icon,
    customContent,
    onClick,
    onMouseEnter,
    onFocus,
    onContextMenu,
    intent,
    isLoading,
    disabled,
    className,
    render,
    "data-menu-open": dataMenuOpen,
    badge,
    kbd,
    labelBadge,
    truncateLabel,
    title,
  },
  ref,
) {
  const maxButtons = useContext(BottomNavButtonContext);
  const ariaDescriptionId = useId();
  const tooltipText = title ?? ariaDescription;

  const button = (
    <Button
      ref={ref}
      variant="ghost"
      size="xl"
      onClick={onClick}
      onMouseEnter={onMouseEnter}
      onFocus={onFocus}
      onContextMenu={onContextMenu}
      className={cn(bottomNavButtonVariants({ maxButtons, intent }), className)}
      disabled={disabled || isLoading}
      render={render}
      data-menu-open={dataMenuOpen || undefined}
      aria-describedby={ariaDescription ? ariaDescriptionId : undefined}
    >
      {ariaDescription && (
        <span id={ariaDescriptionId} className="sr-only">
          {ariaDescription}
        </span>
      )}
      {isLoading ? (
        <Spinner className="short:size-5 size-6" />
      ) : (
        <span
          className={cn(
            "short:[&>svg]:size-5 relative flex items-center justify-center [&>svg]:size-6",
            customContent ? "short:h-5 h-6" : "short:size-5 size-6",
          )}
        >
          {customContent ?? icon}
          {badge !== undefined && badge > 0 && (
            <Badge
              variant="default"
              className="absolute -top-1 -right-2 flex h-4 min-w-4 items-center justify-center px-1 text-[10px]"
            >
              {badge > 99 ? "99+" : badge}
            </Badge>
          )}
        </span>
      )}
      <span
        className={cn(
          "relative",
          labelVariants({ maxButtons, truncateLabel }),
          kbd && labelFlexVariants({ maxButtons }),
        )}
      >
        {label}
        {kbd && <Kbd className={kbdVariants({ maxButtons })}>{kbd}</Kbd>}
        {labelBadge && (
          <span className="pointer-events-none absolute -top-1 -right-2">
            {labelBadge}
          </span>
        )}
      </span>
    </Button>
  );

  if (!tooltipText) return button;

  return (
    <Tooltip>
      <TooltipTrigger render={button} />
      <TooltipContent side="top" className="text-center whitespace-pre-line">
        {tooltipText}
      </TooltipContent>
    </Tooltip>
  );
});
