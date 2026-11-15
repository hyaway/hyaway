// Copyright 2026 hyAway contributors
// SPDX-License-Identifier: Apache-2.0

import {
  ThumbnailItemActionsContext,
  isThumbnailCommand,
} from "./thumbnail-item-actions-context";
import { useThumbnailItemActions } from "./use-thumbnail-item-actions";
import type { ReactNode } from "react";
import type { ThumbnailItemActionData } from "./use-thumbnail-item-actions";
import { useThumbnailActionBindings } from "@/stores/thumbnail-interaction-settings-store";

interface ThumbnailItemActionsProviderProps {
  item: ThumbnailItemActionData;
  hideReviewActions?: boolean;
  children: ReactNode;
}

export function ThumbnailItemActionsProvider({
  children,
  ...props
}: ThumbnailItemActionsProviderProps) {
  const bindings = useThumbnailActionBindings();
  if (!bindings.some(({ action }) => isThumbnailCommand(action)))
    return children;
  return (
    <ThumbnailCommandProvider {...props}>{children}</ThumbnailCommandProvider>
  );
}

function ThumbnailCommandProvider({
  item,
  hideReviewActions,
  children,
}: ThumbnailItemActionsProviderProps) {
  const actions = useThumbnailItemActions(item, hideReviewActions);
  return (
    <ThumbnailItemActionsContext value={actions}>
      {children}
    </ThumbnailItemActionsContext>
  );
}
