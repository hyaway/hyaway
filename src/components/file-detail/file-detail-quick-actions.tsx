// Copyright 2026 hyAway contributors
// SPDX-License-Identifier: Apache-2.0

import { FileActionsProvider } from "@/components/file-actions/file-action-executor";
import { FileQuickActionsMenu } from "@/components/file-actions/file-quick-actions-menu";
import { getCachedSingleFileMetadata } from "@/integrations/hydrus-api/queries/file-metadata-cache";
import { useQuickActionButtons } from "@/stores/quick-actions-store";
import type { QuickAction } from "@/lib/quick-actions";
import type { FileMetadata } from "@/integrations/hydrus-api/models";
import type { ReactNode } from "react";

const UNSUPPORTED_FILE_DETAIL_ACTIONS: ReadonlyArray<QuickAction["type"]> = [
  "open",
  "hideFromView",
];

function useFileDetailQuickActionButtons() {
  return useQuickActionButtons().filter(
    ({ action }) => !UNSUPPORTED_FILE_DETAIL_ACTIONS.includes(action.type),
  );
}

export function FileDetailActionsProvider({
  children,
}: {
  children: ReactNode;
}) {
  const buttons = useFileDetailQuickActionButtons();
  return (
    <FileActionsProvider
      readMetadata={getCachedSingleFileMetadata}
      actionTypes={buttons.map(({ action }) => action.type)}
    >
      {children}
    </FileActionsProvider>
  );
}

export function FileDetailQuickActions({
  data,
  tagsPresentation = "sidebar",
  variant = "outline",
}: {
  data: FileMetadata;
  tagsPresentation?: "sidebar" | "mobile-sidebar";
  variant?: "outline" | "vidstack";
}) {
  const buttons = useFileDetailQuickActionButtons();
  return (
    <FileQuickActionsMenu
      data={data}
      buttons={buttons}
      tagsPresentation={tagsPresentation}
      variant={variant}
    />
  );
}
