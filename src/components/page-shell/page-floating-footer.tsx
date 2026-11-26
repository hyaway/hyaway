// Copyright 2026 hyAway contributors
// SPDX-License-Identifier: Apache-2.0

import { Fragment, useState } from "react";
import { IconDots } from "@tabler/icons-react";

import { BottomNavButton } from "@/components/ui-primitives/bottom-nav-button";
import {
  DropdownMenu,
  DropdownMenuContent,
  DropdownMenuItem,
  DropdownMenuTrigger,
} from "@/components/ui-primitives/dropdown-menu";
import { cn } from "@/lib/utils";
import { FooterPortal } from "../app-shell/footer-portal";
import type { ComponentType, ReactNode, SVGProps } from "react";

export interface FloatingFooterAction {
  id: string;
  label: string;
  icon: ComponentType<SVGProps<SVGSVGElement>>;
  onClick: () => void;
  /** Custom item to render when this action appears in the overflow menu */
  renderOverflow?: (action: FloatingFooterAction) => ReactNode;
  variant?: "default" | "destructive";
  href?: string;
  download?: boolean;
  external?: boolean;
  isPending?: boolean;
  /** Whether the action is disabled */
  disabled?: boolean;
  /** If true, this action will always be in the overflow menu */
  overflowOnly?: boolean;
  /** Tooltip text (shown on hover) */
  title?: string;
  /** Optional intent preload callback invoked on hover/focus */
  onPreload?: () => void;
}

interface PageFloatingFooterProps {
  /** Actions to display */
  actions?: Array<FloatingFooterAction>;
  /** Content to display on the left (e.g., refetch button) */
  leftContent?: ReactNode;
  /** Optional className for the floating footer */
  className?: string;
}

/** Maximum visible action buttons (excluding overflow) */
const MAX_VISIBLE_ACTIONS = 2;

export function PageFloatingFooter({
  actions = [],
  leftContent,
  className,
}: PageFloatingFooterProps) {
  const [menuOpen, setMenuOpen] = useState(false);

  // Separate actions into always-overflow and normal actions
  const alwaysOverflowActions = actions.filter((a) => a.overflowOnly);
  const normalActions = actions.filter((a) => !a.overflowOnly);

  // Split normal actions into visible and overflow
  const visibleActions = normalActions.slice(0, MAX_VISIBLE_ACTIONS);
  const overflowFromNormal = normalActions.slice(MAX_VISIBLE_ACTIONS);

  // Combine overflow actions: normal overflow first, then always-overflow
  const overflowActions = [...overflowFromNormal, ...alwaysOverflowActions];
  const hasOverflow = overflowActions.length > 0;

  return (
    <FooterPortal>
      <div
        className={cn(
          "flex h-full items-center justify-center gap-1",
          className,
        )}
        data-menu-open={menuOpen || undefined}
      >
        {/* Left content (e.g., refetch button) */}
        {leftContent}
        {/* Visible actions */}
        {visibleActions.map((action) => (
          <ActionButton key={action.id} action={action} />
        ))}

        {/* Overflow menu */}
        {hasOverflow && (
          <DropdownMenu open={menuOpen} onOpenChange={setMenuOpen}>
            <DropdownMenuTrigger
              render={
                <BottomNavButton
                  label="More"
                  icon={<IconDots className="size-6" />}
                />
              }
            />
            <DropdownMenuContent side="top" align="center">
              {overflowActions.map((action) =>
                action.renderOverflow ? (
                  <Fragment key={action.id}>
                    {action.renderOverflow(action)}
                  </Fragment>
                ) : (
                  <OverflowActionItem key={action.id} action={action} />
                ),
              )}
            </DropdownMenuContent>
          </DropdownMenu>
        )}
      </div>
    </FooterPortal>
  );
}

export function OverflowActionItem({
  action,
  children,
}: {
  action: FloatingFooterAction;
  children?: ReactNode;
}) {
  const content = children ?? (
    <>
      <action.icon />
      {action.label}
    </>
  );

  return (
    <DropdownMenuItem
      // Link actions navigate/download via the rendered <a>; don't also
      // fire onClick or it happens twice (e.g. double download).
      onClick={action.href ? undefined : action.onClick}
      onMouseEnter={action.onPreload}
      onFocus={action.onPreload}
      variant={action.variant}
      disabled={action.disabled}
      title={action.title}
      render={
        action.href ? (
          <a
            href={action.href}
            download={action.download || undefined}
            target={action.external ? "_blank" : undefined}
            rel={action.external ? "noopener noreferrer" : undefined}
          />
        ) : undefined
      }
    >
      {action.disabled && action.title ? (
        <div className="flex flex-col gap-1">
          <span className="flex items-center gap-3">{content}</span>
          <span className="text-muted-foreground text-xs/4">
            {action.title}
          </span>
        </div>
      ) : (
        content
      )}
    </DropdownMenuItem>
  );
}

function ActionButton({ action }: { action: FloatingFooterAction }) {
  return (
    <BottomNavButton
      label={action.label}
      icon={<action.icon className="size-6" />}
      // Link actions navigate/download via the rendered <a>; don't also
      // fire onClick or it happens twice (e.g. double download).
      onClick={action.href ? undefined : action.onClick}
      onMouseEnter={action.onPreload}
      onFocus={action.onPreload}
      intent={action.variant}
      isLoading={action.isPending}
      disabled={action.disabled}
      title={action.title}
      render={
        action.href ? (
          <a
            href={action.href}
            download={action.download || undefined}
            target={action.external ? "_blank" : undefined}
            rel={action.external ? "noopener noreferrer" : undefined}
          />
        ) : undefined
      }
    />
  );
}
