// Copyright 2026 hyAway contributors
// SPDX-License-Identifier: Apache-2.0

import { expect, test } from "vitest";
import { resolveAddToScratchpad } from "./file-scratchpad-operation";
import { MIN_CREATE_PAGE_CLIENT_API_VERSION } from "@/integrations/hydrus-api/models";

const ready = {
  canManagePages: true,
  apiVersion: MIN_CREATE_PAGE_CLIENT_API_VERSION,
  apiVersionFailed: false,
  isPending: false,
};

test("the supported API threshold permits adding files without metadata", () => {
  expect(resolveAddToScratchpad(42, ready)).toEqual({ status: "ready" });
});

test.each([0, -1, 1.5, NaN, Infinity, Number.MAX_SAFE_INTEGER + 1])(
  "refuses invalid file ID %s",
  (fileId) => {
    expect(resolveAddToScratchpad(fileId, ready)).toMatchObject({
      status: "unavailable",
      reason: "invalid-file",
    });
  },
);

test.each([
  [{ canManagePages: undefined }, "permissions-loading"],
  [{ canManagePages: false }, "missing-permission"],
  [{ apiVersion: undefined }, "api-version-loading"],
  [{ apiVersion: undefined, apiVersionFailed: true }, "api-version-failed"],
  [{ apiVersion: MIN_CREATE_PAGE_CLIENT_API_VERSION - 1 }, "unsupported-api"],
  [{ isPending: true }, "pending"],
] as const)("refuses unavailable capabilities %j", (capabilities, reason) => {
  expect(
    resolveAddToScratchpad(42, { ...ready, ...capabilities }),
  ).toMatchObject({
    status: "unavailable",
    reason,
  });
});

test("a failed refresh does not discard an already known supported version", () => {
  expect(
    resolveAddToScratchpad(42, { ...ready, apiVersionFailed: true }),
  ).toEqual({ status: "ready" });
});
