// Copyright 2026 hyAway contributors
// SPDX-License-Identifier: Apache-2.0

import { expect, it } from "vitest";
import { getConfiguredNamespaces } from "./tag-utils";

it("combines, normalizes, and deduplicates configured namespaces", () => {
  expect(
    getConfiguredNamespaces(
      { "": [], null: [], Creator: [], series: [], "invalid:tag": [] },
      [{ namespaces: [" creator ", "character", "NULL", "", "invalid:tag"] }],
    ),
  ).toEqual(["character", "creator", "series"]);
});
