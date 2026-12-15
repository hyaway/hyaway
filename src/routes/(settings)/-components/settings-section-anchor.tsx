// Copyright 2026 hyAway contributors
// SPDX-License-Identifier: Apache-2.0

import type { ReactNode } from "react";

interface SettingsSectionAnchorProps {
  id: string;
  children: ReactNode;
}

export function SettingsSectionAnchor({
  id,
  children,
}: SettingsSectionAnchorProps) {
  return (
    <div
      id={id}
      className="short:scroll-mt-[calc(var(--header-height-short)+1rem)] scroll-mt-[calc(var(--header-height)+1rem)]"
    >
      {children}
    </div>
  );
}
