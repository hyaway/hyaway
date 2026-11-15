// Copyright 2026 hyAway contributors
// SPDX-License-Identifier: Apache-2.0

import { use } from "react";
import {
  ThumbnailActionRuntimeContext,
  ThumbnailItemActionsContext,
} from "./thumbnail-item-actions-context";
import {
  useThumbnailItemActions,
  useThumbnailReviewActions,
  useThumbnailStatisticsActions,
} from "./use-thumbnail-item-actions";
import { useThumbnailGalleryItemContext } from "./thumbnail-gallery-context";
import {
  THUMBNAIL_ACTION_DEFINITIONS,
  THUMBNAIL_RUNTIME_FAMILIES,
} from "./thumbnail-action-definitions";
import type { ReactNode } from "react";
import type { ThumbnailItemActionData } from "./use-thumbnail-item-actions";
import type { ThumbnailActionRuntime } from "./thumbnail-item-actions-context";
import type { ThumbnailRuntimeFamily } from "./thumbnail-action-definitions";
import type { ThumbnailAction } from "@/stores/thumbnail-interaction-settings-store";
import {
  useBoundFileManagementActions,
  useFileOpeningActions,
  useFilePageActions,
} from "@/hooks/use-file-actions";
import { useThumbnailActionBindings } from "@/stores/thumbnail-interaction-settings-store";
import { useFileRatingActions } from "@/hooks/use-file-rating-actions";
import { useFileTagActions } from "@/hooks/use-file-tag-actions";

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
  const families = new Set<ThumbnailRuntimeFamily>();
  for (const { action } of bindings)
    for (const family of getBindingRuntimeFamilies(action))
      families.add(family);
  if (families.size === 0) return children;
  return (
    <ThumbnailRuntimeProvider {...props} families={families}>
      <ResolvedActionsProvider item={props.item}>
        {children}
      </ResolvedActionsProvider>
    </ThumbnailRuntimeProvider>
  );
}

function getBindingRuntimeFamilies(
  action: ThumbnailAction,
): ReadonlyArray<ThumbnailRuntimeFamily> {
  const definition = THUMBNAIL_ACTION_DEFINITIONS[action.type];
  return definition.presentation === "command" ? [definition.family] : [];
}

export function ThumbnailActionRuntimeProvider({
  families,
  ...props
}: ThumbnailItemActionsProviderProps & {
  families: ReadonlyArray<ThumbnailRuntimeFamily>;
}) {
  return <ThumbnailRuntimeProvider {...props} families={new Set(families)} />;
}

export function ThumbnailMenuActionsProvider(
  props: ThumbnailItemActionsProviderProps,
) {
  return (
    <ThumbnailActionRuntimeProvider
      {...props}
      families={THUMBNAIL_ACTION_DEFINITIONS.contextMenu.requires}
    >
      <ResolvedActionsProvider item={props.item}>
        {props.children}
      </ResolvedActionsProvider>
    </ThumbnailActionRuntimeProvider>
  );
}

interface RuntimeProviderProps extends ThumbnailItemActionsProviderProps {
  families: ReadonlySet<ThumbnailRuntimeFamily>;
}

function ThumbnailRuntimeProvider(props: RuntimeProviderProps) {
  const runtime = use(ThumbnailActionRuntimeContext);
  for (const family of THUMBNAIL_RUNTIME_FAMILIES) {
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
      case "ratings":
        return <RatingsRuntime {...props} />;
      case "tags":
        return <TagsRuntime {...props} />;
      default:
        family satisfies never;
        throw new Error("Unhandled thumbnail runtime family.");
    }
  }
  return props.children;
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
  const { reviewSource, readMetadata } = useThumbnailGalleryItemContext();
  const management = useBoundFileManagementActions(
    props.item,
    reviewSource,
    readMetadata,
  );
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

function RatingsRuntime(props: RuntimeProviderProps) {
  const { readMetadata } = useThumbnailGalleryItemContext();
  const ratings = useFileRatingActions(readMetadata);
  return <RuntimeLayer {...props} value={{ ratings }} />;
}

function TagsRuntime(props: RuntimeProviderProps) {
  const { readMetadata } = useThumbnailGalleryItemContext();
  const tags = useFileTagActions(readMetadata);
  return <RuntimeLayer {...props} value={{ tags }} />;
}

function ResolvedActionsProvider({
  item,
  children,
}: Pick<ThumbnailItemActionsProviderProps, "item" | "children">) {
  const actions = useThumbnailItemActions(item);
  return (
    <ThumbnailItemActionsContext value={actions}>
      {children}
    </ThumbnailItemActionsContext>
  );
}
