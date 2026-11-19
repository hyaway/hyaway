// Copyright 2026 hyAway contributors
// SPDX-License-Identifier: Apache-2.0

import { useCallback, useEffect, useRef, useState } from "react";
import { Link, useNavigate } from "@tanstack/react-router";
import {
  IconBolt,
  IconBoltFilled,
  IconDots,
  IconExternalLink,
} from "@tabler/icons-react";
import { cva } from "class-variance-authority";
import { THUMBNAIL_ACTION_DEFINITIONS } from "./thumbnail-action-definitions";
import { getThumbnailActionLayout } from "./thumbnail-action-layout";
import type { FileItemActions } from "@/components/file-actions/file-action-executor";

import type { ComponentProps, ReactNode } from "react";
import type { LinkOptions } from "@tanstack/react-router";
import type { VariantProps } from "class-variance-authority";
import type { ThumbnailAction } from "@/stores/thumbnail-interaction-settings-store";
import type { FileCommandAction } from "@/lib/file-commands";
import type {
  QuickActionButton,
  QuickRatingMenuAction,
} from "@/lib/quick-actions";
import {
  FileCommandIcon,
  FileRatingActionButton,
  FileRatingServiceIcon,
} from "@/components/file-actions/file-rating-action";

import {
  ContextMenu,
  ContextMenuButtonTrigger,
  ContextMenuTrigger,
} from "@/components/ui-primitives/context-menu";
import { Button } from "@/components/ui-primitives/button";
import {
  DropdownMenu,
  DropdownMenuContent,
  DropdownMenuItem,
  DropdownMenuTrigger,
} from "@/components/ui-primitives/dropdown-menu";
import { cn } from "@/lib/utils";

const DEFAULT_PRIMARY_ACTION: ThumbnailAction = { type: "open" };
const DEFAULT_SECONDARY_ACTION: ThumbnailAction = { type: "contextMenu" };
const EMPTY_BUTTONS: Array<QuickActionButton> = [];

export const THUMBNAIL_HOVER_ZOOM_SCALE = 1.04;

const quickActionRowVariants = cva("absolute flex", {
  variants: {
    displayMode: {
      "button-combined": "right-1 bottom-1 h-11",
      "footer-below": "text-card-foreground bg-card/95 inset-x-0 bottom-0 h-11",
      "footer-below-combined":
        "text-card-foreground bg-card/95 inset-x-0 bottom-0 h-11",
      "hover-overlay-bottom": "inset-x-0 bottom-0 h-11",
      "hover-overlay-bottom-combined": "inset-x-0 bottom-0 h-11",
      "overlay-bottom": "inset-x-0 bottom-0 h-11",
      "overlay-bottom-combined": "inset-x-0 bottom-0 h-11",
      "footer-strip-combined":
        "text-muted-foreground bg-muted inset-x-0 bottom-0 h-6",
      hidden: null,
    },
  },
  compoundVariants: [
    {
      displayMode: ["hover-overlay-bottom", "hover-overlay-bottom-combined"],
      className:
        "pointer-hover:opacity-0 pointer-hover:group-hover:opacity-100 opacity-100 transition-opacity duration-(--gallery-hover-zoom-duration) ease-out group-has-[:is(:focus-visible,[data-keyboard-focus-visible]:focus-within)]:opacity-100 group-data-menu-open:opacity-100 focus-within:opacity-100",
    },
  ],
});

const quickActionButtonVariants = cva(
  "pointer-events-auto rounded-none border-0 bg-clip-border p-0 shadow-none transition-none focus-visible:z-10 focus-visible:ring-0 focus-visible:inset-ring-3 focus-visible:inset-ring-black dark:focus-visible:inset-ring-white",
  {
    variants: {
      displayMode: {
        "button-combined": "size-11 min-w-11",
        "footer-below": "h-11 w-auto min-w-11 flex-1",
        "footer-below-combined": "h-11 w-auto min-w-11 flex-1",
        "hover-overlay-bottom": "h-11 w-auto min-w-11 flex-1",
        "hover-overlay-bottom-combined": "h-11 w-auto min-w-11 flex-1",
        "overlay-bottom": "h-11 w-auto min-w-11 flex-1",
        "overlay-bottom-combined": "h-11 w-auto min-w-11 flex-1",
        "footer-strip-combined":
          "group/quick-actions @container h-6 w-auto min-w-0 flex-1 justify-end pr-1 font-normal [&>svg]:size-4",
        hidden: null,
      },
    },
    compoundVariants: [
      {
        displayMode: [
          "footer-below",
          "footer-below-combined",
          "footer-strip-combined",
        ],
        className:
          "hover:bg-sidebar-accent hover:text-sidebar-accent-foreground dark:hover:bg-sidebar-accent active:bg-sidebar-accent active:text-sidebar-accent-foreground focus-visible:bg-sidebar-accent focus-visible:text-sidebar-accent-foreground aria-expanded:bg-sidebar-accent aria-expanded:text-sidebar-accent-foreground",
      },
      {
        displayMode: [
          "button-combined",
          "hover-overlay-bottom",
          "hover-overlay-bottom-combined",
          "overlay-bottom",
          "overlay-bottom-combined",
        ],
        className:
          "hover:bg-accent/80 hover:text-accent-foreground/80 dark:hover:bg-accent/50 dark:hover:text-accent-foreground focus-visible:bg-accent/80 focus-visible:text-accent-foreground/80 dark:focus-visible:bg-accent/50 dark:focus-visible:text-accent-foreground aria-expanded:bg-accent/80 aria-expanded:text-accent-foreground/80 dark:aria-expanded:bg-accent/50 dark:aria-expanded:text-accent-foreground dark:[--accent-foreground:var(--primary-foreground)] dark:[--accent:var(--primary)]",
      },
      {
        displayMode: [
          "button-combined",
          "hover-overlay-bottom",
          "hover-overlay-bottom-combined",
          "overlay-bottom",
          "overlay-bottom-combined",
        ],
        className: "bg-neutral-900/15 text-neutral-50",
      },
    ],
  },
);

interface ThumbnailGalleryItemFrameProps extends ComponentProps<"div"> {
  menuOpen?: boolean;
}

export function ThumbnailGalleryItemFrame({
  menuOpen = false,
  className,
  ...props
}: ThumbnailGalleryItemFrameProps) {
  return (
    <div
      data-menu-open={menuOpen ? "" : undefined}
      className={cn("group relative h-full w-full", className)}
      {...props}
    />
  );
}

interface ThumbnailGalleryItemPrimaryActionProps {
  fileLink: LinkOptions;
  width: number;
  itemIndex: number;
  tabIndex: number;
  setFocusTarget?: (element: HTMLElement | null, itemIndex: number) => void;
  onFocus?: (itemIndex: number) => void;
  "aria-label": string;
  className?: string;
  contextMenu?: (
    anchor: Element | undefined,
    quickActionsOnly: boolean,
    ratingServiceKey?: string,
  ) => ReactNode;
  ratingMenu?: (action: QuickRatingMenuAction) => ReactNode;
  primaryAction?: ThumbnailAction;
  commands?: FileItemActions;
  buttons?: Array<QuickActionButton>;
  displayMode?: NonNullable<
    VariantProps<typeof quickActionRowVariants>["displayMode"]
  >;
  buttonsClassName?: string;
  stripContent?: ReactNode;
  secondaryAction?: ThumbnailAction;
  onMenuOpenChange?: (open: boolean) => void;
}

export function ThumbnailGalleryItemPrimaryAction({
  fileLink,
  width,
  itemIndex,
  tabIndex,
  setFocusTarget,
  onFocus,
  className,
  contextMenu,
  ratingMenu,
  primaryAction = DEFAULT_PRIMARY_ACTION,
  commands,
  buttons = EMPTY_BUTTONS,
  displayMode = "hover-overlay-bottom",
  buttonsClassName,
  stripContent,
  secondaryAction = DEFAULT_SECONDARY_ACTION,
  onMenuOpenChange,
  "aria-label": ariaLabel,
}: ThumbnailGalleryItemPrimaryActionProps) {
  const navigate = useNavigate();
  const primaryRef = useRef<HTMLElement | null>(null);
  const [menu, setMenu] = useState<{
    anchor?: Element;
    quickActions: boolean;
    ratingServiceKey?: string;
  }>({ quickActions: false });
  const [overflowOpen, setOverflowOpen] = useState(false);
  const isStrip = displayMode === "footer-strip-combined";
  const { visibleButtons, overflowButtons, showOverflow, isCombined } =
    getThumbnailActionLayout(buttons, width, displayMode);
  const actionButtonClassName = quickActionButtonVariants({ displayMode });
  const combinedIcon = (
    <>
      <IconBolt className="pointer-hover:group-hover/quick-actions:hidden size-5 group-focus-visible/quick-actions:hidden group-aria-expanded/quick-actions:hidden" />
      <IconBoltFilled className="pointer-hover:group-hover/quick-actions:block hidden size-5 group-focus-visible/quick-actions:block group-aria-expanded/quick-actions:block" />
    </>
  );
  // Removing an open trigger on resize does not emit a menu close event.
  useEffect(() => {
    if (overflowOpen && !showOverflow) {
      setOverflowOpen(false);
      onMenuOpenChange?.(false);
      primaryRef.current?.focus({ preventScroll: true });
    }
  }, [overflowOpen, showOverflow, onMenuOpenChange]);
  const setPrimaryRef = useCallback(
    (element: HTMLElement | null) => {
      primaryRef.current = element;
      setFocusTarget?.(element, itemIndex);
    },
    [itemIndex, setFocusTarget],
  );

  const primaryProps = {
    ref: setPrimaryRef,
    "data-slot": "thumbnail-primary-action",
    className: cn("absolute inset-0 z-10 outline-hidden", className),
    tabIndex,
    "aria-label": ariaLabel,
    onFocus: () => onFocus?.(itemIndex),
  };
  let primary: ReactNode;
  switch (primaryAction.type) {
    case "none":
      primary = (
        <button
          {...primaryProps}
          type="button"
          aria-disabled="true"
          className={cn(primaryProps.className, "border-0 bg-transparent p-0")}
        />
      );
      break;
    case "open":
      primary = (
        <Link {...primaryProps} to={fileLink.to} params={fileLink.params} />
      );
      break;
    case "contextMenu":
    case "quickActions":
    case "ratingMenu":
      primary = (
        <ContextMenuButtonTrigger
          {...primaryProps}
          aria-description={
            THUMBNAIL_ACTION_DEFINITIONS[primaryAction.type].label
          }
          className={cn(primaryProps.className, "border-0 bg-transparent p-0")}
        />
      );
      break;
    default: {
      const command = getFileCommand(primaryAction, commands);
      primary = (
        <button
          {...primaryProps}
          type="button"
          aria-disabled={command.disabled}
          aria-description={command.disabledReason ?? command.label}
          className={cn(primaryProps.className, "border-0 bg-transparent p-0")}
          onClick={command.onClick}
        />
      );
      break;
    }
  }

  const content = (
    <>
      {primary}
      {(visibleButtons.length > 0 || showOverflow) && (
        <ThumbnailGalleryItemInteractionLayer>
          <div
            data-slot="thumbnail-quick-actions"
            data-appearance={displayMode}
            className={cn(
              quickActionRowVariants({ displayMode }),
              buttonsClassName,
            )}
          >
            {visibleButtons.map(({ id, action }) => (
              <ThumbnailActionButton
                key={id}
                action={action}
                commands={commands}
                fileLink={fileLink}
                fileLabel={ariaLabel}
                tabIndex={tabIndex}
                className={actionButtonClassName}
                onFocus={() => onFocus?.(itemIndex)}
              />
            ))}
            {showOverflow && (
              <DropdownMenu
                modal={false}
                open={overflowOpen}
                onOpenChange={(open) => {
                  setOverflowOpen(open);
                  onMenuOpenChange?.(open);
                }}
              >
                <DropdownMenuTrigger
                  render={
                    <Button
                      variant="ghost"
                      size="icon"
                      className={cn(
                        "group/quick-actions",
                        actionButtonClassName,
                      )}
                    />
                  }
                  aria-label={`More actions for ${ariaLabel}`}
                  title={isStrip ? "Quick actions" : undefined}
                  tabIndex={tabIndex}
                  onFocus={() => onFocus?.(itemIndex)}
                >
                  {isStrip && stripContent}
                  {isCombined ? combinedIcon : <IconDots className="size-5" />}
                </DropdownMenuTrigger>
                <DropdownMenuContent
                  align="end"
                  side="top"
                  showBackdrop={false}
                  onContextMenu={(event) => event.stopPropagation()}
                  className="bg-popover/95 supports-backdrop-filter:bg-popover/75 w-auto border-0 bg-clip-border shadow-none ring-0 backdrop-blur-sm"
                >
                  {overflowButtons.map(({ id, action }) => (
                    <ThumbnailOverflowAction
                      key={id}
                      action={action}
                      commands={commands}
                      fileLink={fileLink}
                      ratingMenu={ratingMenu}
                    />
                  ))}
                </DropdownMenuContent>
              </DropdownMenu>
            )}
          </div>
        </ThumbnailGalleryItemInteractionLayer>
      )}
    </>
  );

  let secondaryContent = content;
  switch (secondaryAction.type) {
    case "none":
      break;
    case "open":
      secondaryContent = (
        <div
          onContextMenu={(event) => {
            event.preventDefault();
            event.stopPropagation();
            void navigate({ to: fileLink.to, params: fileLink.params });
          }}
        >
          {content}
        </div>
      );
      break;
    case "contextMenu":
    case "quickActions":
    case "ratingMenu":
      if (contextMenu)
        secondaryContent = <ContextMenuTrigger>{content}</ContextMenuTrigger>;
      break;
    default: {
      const command = getFileCommand(secondaryAction, commands);
      secondaryContent = (
        <div
          onContextMenu={(event) => {
            event.preventDefault();
            event.stopPropagation();
            command.onClick();
          }}
        >
          {content}
        </div>
      );
      break;
    }
  }

  if (!contextMenu) return secondaryContent;

  return (
    <ContextMenu
      orientation={
        menu.ratingServiceKey !== undefined ? "horizontal" : "vertical"
      }
      onOpenChange={(open, details) => {
        if (open) {
          const action =
            details.trigger === primaryRef.current
              ? primaryAction
              : secondaryAction;
          const ratingTrigger = details.trigger?.hasAttribute(
            "data-rating-service-key",
          );
          setMenu({
            anchor: details.trigger,
            quickActions: action.type === "quickActions",
            ratingServiceKey: ratingTrigger
              ? (details.trigger?.getAttribute("data-rating-service-key") ?? "")
              : action.type === "ratingMenu"
                ? (action.serviceKey ?? "")
                : undefined,
          });
        }
        onMenuOpenChange?.(open);
      }}
    >
      {secondaryContent}
      {contextMenu(menu.anchor, menu.quickActions, menu.ratingServiceKey)}
    </ContextMenu>
  );
}

function ThumbnailActionButton({
  action,
  commands,
  fileLink,
  fileLabel,
  tabIndex,
  className,
  onFocus,
}: {
  action: QuickActionButton["action"];
  commands?: FileItemActions;
  fileLink: LinkOptions;
  fileLabel: string;
  tabIndex: number;
  className: string;
  onFocus: () => void;
}) {
  const { icon: ActionIcon, label } = THUMBNAIL_ACTION_DEFINITIONS[action.type];
  const buttonProps = {
    variant: "ghost",
    size: "icon",
    className,
    "aria-label": `${label} for ${fileLabel}`,
    title: label,
    tabIndex,
    onFocus,
  } satisfies ComponentProps<typeof Button>;

  switch (action.type) {
    case "ratingMenu": {
      const service = commands?.getRatingService(action.serviceKey ?? "");
      const pickerLabel = service ? `Pick ${service.name} rating` : label;
      return (
        <ContextMenuButtonTrigger
          render={
            <Button
              {...buttonProps}
              aria-label={`${pickerLabel} for ${fileLabel}`}
              title={pickerLabel}
            />
          }
          data-rating-service-key={action.serviceKey ?? ""}
        >
          {service ? (
            <FileRatingServiceIcon
              serviceKey={action.serviceKey ?? ""}
              service={service}
              className="size-5"
            />
          ) : (
            <ActionIcon className="size-5" />
          )}
        </ContextMenuButtonTrigger>
      );
    }
    case "open":
      return (
        <Button
          {...buttonProps}
          nativeButton={false}
          role="link"
          render={<Link to={fileLink.to} params={fileLink.params} />}
        >
          <ActionIcon className="size-5" />
        </Button>
      );
    default: {
      const command = getFileCommand(action, commands);
      const props = {
        ...buttonProps,
        className: cn(
          buttonProps.className,
          command.variant === "destructive" &&
            "text-destructive hover:bg-destructive/20 dark:hover:bg-destructive/30",
        ),
        "aria-label": `${command.label} for ${fileLabel}`,
        "aria-description": command.disabledReason,
        title: command.disabledReason ?? command.label,
        disabled: command.disabled,
        focusableWhenDisabled: command.isPending,
        "aria-busy": command.isPending || undefined,
        onClick: command.onClick,
      };
      if (command.rating) {
        return <FileRatingActionButton {...props} rating={command.rating} />;
      }
      return (
        <Button {...props}>
          <FileCommandIcon command={command} className="size-5" />
        </Button>
      );
    }
  }
}

function ThumbnailOverflowAction({
  action,
  commands,
  fileLink,
  ratingMenu,
}: {
  action: QuickActionButton["action"];
  commands?: FileItemActions;
  fileLink: LinkOptions;
  ratingMenu?: (action: QuickRatingMenuAction) => ReactNode;
}) {
  const { icon: ActionIcon, label } = THUMBNAIL_ACTION_DEFINITIONS[action.type];

  switch (action.type) {
    case "ratingMenu":
      if (!ratingMenu)
        throw new Error("Rating menus require a rating menu renderer.");
      return ratingMenu(action);
    case "open":
      return (
        <DropdownMenuItem
          render={<Link to={fileLink.to} params={fileLink.params} />}
        >
          <ActionIcon />
          {label}
        </DropdownMenuItem>
      );
    default: {
      const command = getFileCommand(action, commands);
      return (
        <DropdownMenuItem
          disabled={command.disabled}
          aria-description={command.disabledReason}
          variant={command.variant}
          onClick={command.onClick}
        >
          <FileCommandIcon command={command} />
          {command.label}
          {command.external && (
            <IconExternalLink
              aria-hidden="true"
              className="ml-auto opacity-50"
            />
          )}
        </DropdownMenuItem>
      );
    }
  }
}

function getFileCommand(
  action: FileCommandAction,
  commands: FileItemActions | undefined,
) {
  if (!commands)
    throw new Error("Thumbnail command requires an item action provider");
  return commands.getCommand(action);
}

interface ThumbnailGalleryItemVisualProps extends ComponentProps<"div"> {
  hoverZoom?: boolean;
  menuOpen?: boolean;
}

export function ThumbnailGalleryItemVisual({
  hoverZoom,
  menuOpen = false,
  className,
  style,
  ...props
}: ThumbnailGalleryItemVisualProps) {
  return (
    <div
      data-hover-zoom={hoverZoom ? "image" : undefined}
      style={{
        "--thumbnail-hover-scale": THUMBNAIL_HOVER_ZOOM_SCALE,
        ...style,
      }}
      className={cn(
        "pointer-events-none h-full w-full",
        hoverZoom &&
          "pointer-hover:group-hover:[&_img]:scale-(--thumbnail-hover-scale) [&_img]:transition-transform [&_img]:duration-(--gallery-hover-zoom-duration) [&_img]:ease-out",
        "group-has-[[data-slot=thumbnail-primary-action]:is(:focus-visible,[data-keyboard-focus-visible]:focus-within)]:ring-3 group-has-[[data-slot=thumbnail-primary-action]:is(:focus-visible,[data-keyboard-focus-visible]:focus-within)]:ring-black group-has-[[data-slot=thumbnail-primary-action]:is(:focus-visible,[data-keyboard-focus-visible]:focus-within)]:ring-offset-3 group-has-[[data-slot=thumbnail-primary-action]:is(:focus-visible,[data-keyboard-focus-visible]:focus-within)]:ring-offset-white dark:group-has-[[data-slot=thumbnail-primary-action]:is(:focus-visible,[data-keyboard-focus-visible]:focus-within)]:ring-white dark:group-has-[[data-slot=thumbnail-primary-action]:is(:focus-visible,[data-keyboard-focus-visible]:focus-within)]:ring-offset-black",
        menuOpen &&
          "ring-primary-foreground ring-offset-primary ring-0 ring-offset-3",
        className,
      )}
      {...props}
    />
  );
}

export function ThumbnailGalleryItemInteractionLayer({
  children,
  className,
  ...props
}: ComponentProps<"div">) {
  if (children === undefined || children === null) {
    return null;
  }

  return (
    <div
      className={cn("pointer-events-none absolute inset-0 z-20", className)}
      {...props}
    >
      {children}
    </div>
  );
}
