// Copyright 2026 hyAway contributors
// SPDX-License-Identifier: Apache-2.0

import { FileActionsProvider } from "@/components/file-actions/file-action-executor";
import { isQuickActionType } from "@/lib/quick-actions";
import { useThumbnailActionBindings } from "@/stores/thumbnail-interaction-settings-store";
import { useQuickActionButtons } from "@/stores/quick-actions-store";
import { useThumbnailGalleryItemContext } from "./thumbnail-gallery-context";
import type { ReactNode } from "react";

export function ThumbnailActionsProvider({
  children,
  surface,
}: {
  children: ReactNode;
  surface: "gallery" | "filmstrip";
}) {
  const { readMetadata, reviewSource, reviewFileIds } =
    useThumbnailGalleryItemContext();
  const bindings = useThumbnailActionBindings();
  const buttons = useQuickActionButtons();
  const actionTypes = [
    ...(surface === "gallery"
      ? [bindings.primary.type, bindings.secondary.type]
      : []),
    ...buttons.map(({ action }) => action.type),
  ].filter(isQuickActionType);

  return (
    <FileActionsProvider
      readMetadata={readMetadata}
      reviewSource={reviewSource}
      reviewFileIds={reviewFileIds}
      actionTypes={actionTypes}
    >
      {children}
    </FileActionsProvider>
  );
}
