// Copyright 2026 hyAway contributors
// SPDX-License-Identifier: Apache-2.0

import { PageFloatingFooter } from "@/components/page-shell/page-floating-footer";
import { useReviewActions } from "@/hooks/use-review-actions";
import type { ReactNode } from "react";
import type { FloatingFooterAction } from "@/components/page-shell/page-floating-footer";
import type { ThumbnailGalleryModel } from "./use-thumbnail-gallery-model";

type StandardActionOrder = "loadAllThenShowHidden" | "showHiddenThenLoadAll";

interface ThumbnailGalleryFloatingFooterProps {
  model: ThumbnailGalleryModel;
  actionsBeforeStandard?: Array<FloatingFooterAction>;
  actionsAfterStandard?: Array<FloatingFooterAction>;
  standardActionOrder?: StandardActionOrder;
  leftContent?: ReactNode;
  className?: string;
}

function getStandardActions(
  model: ThumbnailGalleryModel,
  order: StandardActionOrder,
) {
  const { loadAllMetadata, showHiddenFiles } = model.actions;
  const showHiddenActions = showHiddenFiles ? [showHiddenFiles] : [];

  return order === "showHiddenThenLoadAll"
    ? [...showHiddenActions, loadAllMetadata]
    : [loadAllMetadata, ...showHiddenActions];
}

function ThumbnailGalleryFooter({
  model,
  leadingActions = [],
  actionsBeforeStandard = [],
  actionsAfterStandard = [],
  standardActionOrder = "loadAllThenShowHidden",
  leftContent,
  className,
}: ThumbnailGalleryFloatingFooterProps & {
  leadingActions?: Array<FloatingFooterAction>;
}) {
  const standardActions = getStandardActions(model, standardActionOrder);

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
