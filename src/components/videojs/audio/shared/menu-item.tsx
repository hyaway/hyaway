// Copyright 2026 hyAway contributors
// SPDX-License-Identifier: Apache-2.0

import { Menu as MenuPrimitive } from "@videojs/react";
import { IconCheckFilled as CheckIconPrimitive } from "@tabler/icons-react";

import { cn } from "@/lib/resolve-class-name";

export function RadioItem({
  children,
  ...props
}: MenuPrimitive.RadioItemProps) {
  return (
    <MenuPrimitive.RadioItem
      className={cn(
        "group/menu-radio flex cursor-pointer items-center justify-between gap-3 rounded-sm px-2 py-1.5",
        "focus-visible:outline-2 focus-visible:-outline-offset-2 focus-visible:outline-current",
        "media-high-contrast:data-highlighted:highlight-media forced-colors:data-highlighted:highlight-media data-highlighted:bg-(--media-button-highlight)",
        "data-custom:italic",
      )}
      {...props}
    >
      {children}
      <MenuPrimitive.ItemIndicator
        forceMount
        className={
          "ms-auto -me-1 shrink-0 opacity-0 group-aria-checked/menu-radio:opacity-100"
        }
      >
        <CheckIconPrimitive
          className={"size-4.5 shrink-0 opacity-70"}
          aria-hidden
        />
      </MenuPrimitive.ItemIndicator>
    </MenuPrimitive.RadioItem>
  );
}
