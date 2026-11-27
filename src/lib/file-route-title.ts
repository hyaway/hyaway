// Copyright 2026 hyAway contributors
// SPDX-License-Identifier: Apache-2.0

export function fileRouteBeforeLoad({
  params,
}: {
  params: { fileId: string };
}) {
  return {
    getTitle: () => `File ${params.fileId}`,
    getMobileTitle: () => params.fileId,
  };
}
