// Copyright 2026 hyAway contributors
// SPDX-License-Identifier: Apache-2.0

import { expect, test } from "vitest";
import { getConfiguredTagOperation } from "./file-tag-operations";

test("tag configuration requires operation, service, and a nonempty tag", () => {
  expect(getConfiguredTagOperation(undefined)).toEqual({
    error: "Choose add or remove.",
  });
  expect(getConfiguredTagOperation({ type: "add", tag: "reviewed" })).toEqual({
    error: "Choose a local tag domain.",
  });
  expect(
    getConfiguredTagOperation({ type: "remove", serviceKey: "tags", tag: " " }),
  ).toEqual({ error: "Enter a tag." });
});

test("tag configuration preserves the explicit operation and trims its tag", () => {
  expect(
    getConfiguredTagOperation({
      type: "remove",
      serviceKey: "tags",
      tag: " reviewed ",
    }),
  ).toEqual({
    type: "remove",
    serviceKey: "tags",
    tag: "reviewed",
  });
});
