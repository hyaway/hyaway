// Copyright 2026 hyAway contributors
// SPDX-License-Identifier: Apache-2.0

import { expect, test } from "vitest";
import { cn } from "./resolve-class-name";

test("merges media font sizes without dropping media foreground colors", () => {
  const classes = cn(
    "text-media text-media-controls-foreground",
    "text-media-lg",
  );
  expect(classes.split(" ")).toContain("text-media-controls-foreground");
  expect(classes.split(" ")).toContain("text-media-lg");
  expect(classes.split(" ")).not.toContain("text-media");
});
