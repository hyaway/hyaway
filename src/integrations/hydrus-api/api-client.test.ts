// Copyright 2026 hyAway contributors
// SPDX-License-Identifier: Apache-2.0

import { beforeEach, expect, test, vi } from "vitest";
import { closePage } from "./api-client";

const mocks = vi.hoisted(() => ({
  post: vi.fn(),
}));

vi.mock("./clients/session-key-client", () => ({
  refreshSessionKey: vi.fn(),
  sessionKeyClient: { post: mocks.post },
}));

beforeEach(() => {
  mocks.post.mockReset().mockResolvedValue(undefined);
});

test("closes a Hydrus page by page key", async () => {
  await closePage("page-key");

  expect(mocks.post).toHaveBeenCalledExactlyOnceWith(
    "/manage_pages/close_page",
    { page_key: "page-key" },
  );
});
