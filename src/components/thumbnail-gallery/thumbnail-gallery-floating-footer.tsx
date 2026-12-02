// Copyright 2026 hyAway contributors
// SPDX-License-Identifier: Apache-2.0

import { PageFloatingFooter } from "@/components/page-shell/page-floating-footer";
import { useReviewActions } from "@/hooks/use-review-actions";
import { useGalleryFilterFooterAction } from "./thumbnail-gallery-filter-dropdown";
import type { ReactNode } from "react";
import type { FloatingFooterAction } from "@/components/page-shell/page-floating-footer";
import type { ThumbnailGalleryModel } from "./use-thumbnail-gallery-model";

interface ThumbnailGalleryFloatingFooterProps {
  model: ThumbnailGalleryModel;
  actionsBeforeStandard?: Array<FloatingFooterAction>;
  actionsAfterStandard?: Array<FloatingFooterAction>;
  leftContent?: ReactNode;
  className?: string;
}

function getStandardActions(
  model: ThumbnailGalleryModel,
  filterAction: FloatingFooterAction | null,
) {
  const { loadAllMetadata, showHiddenFiles } = model.actions;
  const showHiddenActions = showHiddenFiles ? [showHiddenFiles] : [];
  const filterActions = filterAction ? [filterAction] : [];

  return [...filterActions, ...showHiddenActions, loadAllMetadata];
}

function ThumbnailGalleryFooter({
  model,
  leadingActions = [],
  actionsBeforeStandard = [],
  actionsAfterStandard = [],
  leftContent,
  className,
}: ThumbnailGalleryFloatingFooterProps & {
  leadingActions?: Array<FloatingFooterAction>;
}) {
  const filterAction = useGalleryFilterFooterAction(
    model.meta.filterViewKey,
    model.state.sourceFileIds.length > 0,
  );
  const standardActions = getStandardActions(model, filterAction);

  return (
    <PageFloatingFooter
      leftContent={leftContent}
      actions={[
        ...leadingActions,
        ...actionsBeforeStandard,
        ...standardActions,
        ...actionsAfterStandard,
      ]}
      className={className}
    />
  );
}

export function ThumbnailGalleryFloatingFooter(
  props: ThumbnailGalleryFloatingFooterProps,
) {
  const reviewActions = useReviewActions();

  return <ThumbnailGalleryFooter {...props} leadingActions={reviewActions} />;
}

export function ThumbnailGalleryStandardFloatingFooter(
  props: ThumbnailGalleryFloatingFooterProps,
) {
  return <ThumbnailGalleryFooter {...props} />;
}
