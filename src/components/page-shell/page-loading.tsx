// Copyright 2026 hyAway contributors
// SPDX-License-Identifier: Apache-2.0

import { ThumbnailGallerySkeleton } from "@/components/thumbnail-gallery/thumbnail-gallery-skeleton";
import { PageHeading } from "./page-heading";
import type { ReactNode } from "react";

interface PageLoadingProps {
  title: string;
  eyebrow?: ReactNode;
  children?: ReactNode;
}

export function PageLoading({ title, eyebrow, children }: PageLoadingProps) {
  return (
    <div className="pb-16">
      {title && <PageHeading title={title} eyebrow={eyebrow} />}
      {children}
      <ThumbnailGallerySkeleton />
    </div>
  );
}
