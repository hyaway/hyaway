// Copyright 2026 hyAway contributors
// SPDX-License-Identifier: Apache-2.0

import { expect, test } from "vitest";
import { mutationTargetsFile } from "./file-mutation-targets";

test.each([
  [{ file_id: 42 }, true],
  [{ fileId: 42 }, true],
  [{ file_ids: [41, 42] }, true],
  [{ file_id: 43 }, false],
  [{ file_ids: [41, 43] }, false],
  [{ file_id: "42" }, false],
  [{ file_ids: ["42"] }, false],
  [{ file_ids: "42" }, false],
  [{ hash: "42" }, false],
  [null, false],
  [undefined, false],
  [42, false],
])("matches numeric file identifiers in %j", (variables, expected) => {
  expect(mutationTargetsFile(variables, 42)).toBe(expected);
});
