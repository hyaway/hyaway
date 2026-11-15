// Copyright 2026 hyAway contributors
// SPDX-License-Identifier: Apache-2.0

import { use } from "react";
import {
  ThumbnailActionRuntimeContext,
  ThumbnailItemActionsContext,
  getThumbnailCommandFamily,
  isThumbnailCommand,
} from "./thumbnail-item-actions-context";
import {
  useThumbnailItemActions,
  useThumbnailReviewActions,
  useThumbnailStatisticsActions,
} from "./use-thumbnail-item-actions";
import { useThumbnailGalleryItemContext } from "./thumbnail-gallery-context";
import type { ReactNode } from "react";
import type { ThumbnailItemActionData } from "./use-thumbnail-item-actions";
import type {
  ThumbnailActionRuntime,
  ThumbnailCommandFamily,
} from "./thumbnail-item-actions-context";
import {
  useBoundFileManagementActions,
  useFileOpeningActions,
  useFilePageActions,
} from "@/hooks/use-file-actions";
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
  const families = new Set<ThumbnailCommandFamily>();
  for (const { action } of bindings)
    if (isThumbnailCommand(action))
      families.add(getThumbnailCommandFamily(action));
  if (families.size === 0) return children;
  return (
    <ThumbnailRuntimeProvider {...props} families={families}>
      {children}
    </ThumbnailRuntimeProvider>
  );
}

const MENU_FAMILIES = new Set<ThumbnailCommandFamily>([
  "management",
  "opening",
  "scratchpad",
  "statistics",
  "review",
]);

export function ThumbnailMenuActionsProvider(
  props: ThumbnailItemActionsProviderProps,
) {
  return <ThumbnailRuntimeProvider {...props} families={MENU_FAMILIES} />;
}

interface RuntimeProviderProps extends ThumbnailItemActionsProviderProps {
  families: ReadonlySet<ThumbnailCommandFamily>;
}

function ThumbnailRuntimeProvider(props: RuntimeProviderProps) {
  const runtime = use(ThumbnailActionRuntimeContext);
  for (const family of MENU_FAMILIES) {
    if (!props.families.has(family)) continue;
    if (runtime[family]) continue;
    switch (family) {
      case "management":
        return <ManagementRuntime {...props} />;
      case "opening":
        return <OpeningRuntime {...props} />;
      case "scratchpad":
        return <ScratchpadRuntime {...props} />;
      case "statistics":
        return <StatisticsRuntime {...props} />;
      case "review":
        return <ReviewRuntime {...props} />;
      default:
        family satisfies never;
        throw new Error("Unhandled thumbnail runtime family.");
    }
  }
  return <ResolvedActionsProvider {...props} />;
}

function RuntimeLayer({
  value,
  ...props
}: RuntimeProviderProps & { value: ThumbnailActionRuntime }) {
  const parent = use(ThumbnailActionRuntimeContext);
  return (
    <ThumbnailActionRuntimeContext value={{ ...parent, ...value }}>
      <ThumbnailRuntimeProvider {...props} />
    </ThumbnailActionRuntimeContext>
  );
}

function ManagementRuntime(props: RuntimeProviderProps) {
  const { reviewSource } = useThumbnailGalleryItemContext();
  const management = useBoundFileManagementActions(props.item, reviewSource);
  return <RuntimeLayer {...props} value={{ management }} />;
}

function OpeningRuntime(props: RuntimeProviderProps) {
  const opening = useFileOpeningActions(props.item);
  return <RuntimeLayer {...props} value={{ opening }} />;
}

function ScratchpadRuntime(props: RuntimeProviderProps) {
  const { reviewSource } = useThumbnailGalleryItemContext();
  const scratchpad = useFilePageActions({
    fileId: props.item.file_id,
    reviewSource,
  });
  return <RuntimeLayer {...props} value={{ scratchpad }} />;
}

function StatisticsRuntime(props: RuntimeProviderProps) {
  const statistics = useThumbnailStatisticsActions(props.item);
  return <RuntimeLayer {...props} value={{ statistics }} />;
}

function ReviewRuntime(props: RuntimeProviderProps) {
  const review = useThumbnailReviewActions(props.item, props.hideReviewActions);
  return <RuntimeLayer {...props} value={{ review }} />;
}

function ResolvedActionsProvider({ item, children }: RuntimeProviderProps) {
  const actions = useThumbnailItemActions(item);
  return (
    <ThumbnailItemActionsContext value={actions}>
      {children}
    </ThumbnailItemActionsContext>
  );
}
