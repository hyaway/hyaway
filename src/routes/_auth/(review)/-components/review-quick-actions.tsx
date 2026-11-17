// Copyright 2026 hyAway contributors
// SPDX-License-Identifier: Apache-2.0

import type { FileMetadata } from "@/integrations/hydrus-api/models";
import type { QuickAction } from "@/lib/quick-actions";
import { FileActionsProvider } from "@/components/file-actions/file-action-executor";
import { FileQuickActionsMenu } from "@/components/file-actions/file-quick-actions-menu";
import { getCachedSingleFileMetadata } from "@/integrations/hydrus-api/queries/file-metadata-cache";
import { useQuickActionButtons } from "@/stores/quick-actions-store";
import { useReviewImmersiveMode } from "@/stores/review-settings-store";

const UNSUPPORTED_REVIEW_ACTIONS: ReadonlyArray<QuickAction["type"]> = [
  "hideFromView",
];

export function ReviewQuickActions({
  data,
  variant = "muted",
  tagsPresentation,
}: {
  data: FileMetadata;
  variant?: "muted" | "vidstack";
  tagsPresentation?: "sidebar" | "mobile-sidebar";
}) {
  const immersiveMode = useReviewImmersiveMode();
  const buttons = useQuickActionButtons().filter(
    ({ action }) => !UNSUPPORTED_REVIEW_ACTIONS.includes(action.type),
  );
  return (
    <FileActionsProvider
      readMetadata={getCachedSingleFileMetadata}
      actionTypes={buttons.map(({ action }) => action.type)}
    >
      <FileQuickActionsMenu
        data={data}
        buttons={buttons}
        tagsPresentation={
          tagsPresentation ?? (immersiveMode ? "mobile-sidebar" : "sidebar")
        }
        fileLink={{
          to: "/file/$fileId",
          params: { fileId: String(data.file_id) },
        }}
        variant={variant}
        className={variant === "muted" ? "bg-card/60" : undefined}
      />
    </FileActionsProvider>
  );
}
