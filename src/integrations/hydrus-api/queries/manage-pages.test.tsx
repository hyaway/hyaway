// Copyright 2026 hyAway contributors
// SPDX-License-Identifier: Apache-2.0
// @vitest-environment jsdom

import { act, cleanup, renderHook } from "@testing-library/react";
import { QueryClient, QueryClientProvider } from "@tanstack/react-query";
import { afterEach, beforeEach, expect, test, vi } from "vitest";
import { useClosePageMutation } from "./manage-pages";
import type { ReactNode } from "react";

const mocks = vi.hoisted(() => ({
  closePage: vi.fn(),
  clearLatestOpenedPage: vi.fn(),
  hasPermission: vi.fn(),
  isConfigured: vi.fn(),
}));

vi.mock("../api-client", () => ({
  addFilesToPage: vi.fn(),
  closePage: mocks.closePage,
  createPage: vi.fn(),
  focusPage: vi.fn(),
  getPageInfo: vi.fn(),
  getPages: vi.fn(),
  refreshPage: vi.fn(),
}));
vi.mock("../hydrus-config-store", () => ({
  useIsApiConfigured: mocks.isConfigured,
}));
vi.mock("./access", () => ({
  useHasPermission: mocks.hasPermission,
}));
vi.mock("@/stores/latest-opened-page-store", () => ({
  useLatestOpenedPageActions: () => ({
    clearLatestOpenedPage: mocks.clearLatestOpenedPage,
  }),
}));

let client: QueryClient;

beforeEach(() => {
  vi.resetAllMocks();
  mocks.closePage.mockResolvedValue(undefined);
  mocks.hasPermission.mockReturnValue(true);
  mocks.isConfigured.mockReturnValue(true);
  client = new QueryClient();
});

afterEach(() => {
  cleanup();
  client.clear();
});

function setup() {
  return renderHook(useClosePageMutation, {
    wrapper: ({ children }: { children: ReactNode }) => (
      <QueryClientProvider client={client}>{children}</QueryClientProvider>
    ),
  });
}

test("closes the page and invalidates the cached page list", async () => {
  client.setQueryData(["getPages"], { pages: [] });
  const { result } = setup();

  await act(async () => {
    await result.current.mutateAsync("page-key");
  });

  expect(mocks.closePage).toHaveBeenCalledExactlyOnceWith("page-key");
  expect(mocks.clearLatestOpenedPage).toHaveBeenCalledExactlyOnceWith(
    "page-key",
  );
  expect(client.getQueryState(["getPages"])?.isInvalidated).toBe(true);
});

test("rejects without calling Hydrus when Manage Pages permission is missing", async () => {
  mocks.hasPermission.mockReturnValue(false);
  const { result } = setup();

  await act(async () => {
    await expect(result.current.mutateAsync("page-key")).rejects.toThrow(
      "Hydrus API key is missing Manage pages permission.",
    );
  });

  expect(mocks.closePage).not.toHaveBeenCalled();
});
