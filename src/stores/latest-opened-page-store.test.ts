// Copyright 2026 hyAway contributors
// SPDX-License-Identifier: Apache-2.0
// @vitest-environment jsdom

import { act, cleanup, renderHook } from "@testing-library/react";
import { afterEach, beforeEach, expect, test, vi } from "vitest";
import { PageState, PageType } from "@/integrations/hydrus-api/models";
import type { MediaPage } from "@/integrations/hydrus-api/models";

vi.mock("@/lib/cross-tab-sync", () => ({ setupCrossTabSync: vi.fn() }));

beforeEach(() => {
  vi.resetModules();
  localStorage.clear();
});

afterEach(cleanup);

function mediaPage(pageKey: string): MediaPage {
  return {
    name: "Archive",
    page_key: pageKey,
    page_state: PageState.READY,
    page_type: PageType.FILE_SEARCH,
    is_media_page: true,
    selected: false,
    id: pageKey,
    slug: `archive-${pageKey}`,
  };
}

test("clearing a closed page prevents its name fallback matching another page", async () => {
  const store = await import("./latest-opened-page-store");
  const actions = renderHook(store.useLatestOpenedPageActions).result.current;
  const otherPage = mediaPage("different-key");
  const pageMatch = renderHook(() =>
    store.useLatestOpenedPageMatch([otherPage]),
  );

  act(() => {
    actions.setLatestOpenedPage({
      pageKey: "closed-key",
      pageSlug: "archive-closed-key",
      pageName: "Archive",
    });
  });
  expect(pageMatch.result.current).toBe(otherPage);

  act(() => actions.clearLatestOpenedPage("closed-key"));
  expect(pageMatch.result.current).toBeNull();
});

test("does not clear a newer latest-page reference", async () => {
  const store = await import("./latest-opened-page-store");
  const actions = renderHook(store.useLatestOpenedPageActions).result.current;
  const latestPage = mediaPage("latest-key");
  const pageMatch = renderHook(() =>
    store.useLatestOpenedPageMatch([latestPage]),
  );

  act(() => {
    actions.setLatestOpenedPage({
      pageKey: "latest-key",
      pageSlug: latestPage.slug,
      pageName: latestPage.name,
    });
    actions.clearLatestOpenedPage("closed-key");
  });

  expect(pageMatch.result.current).toBe(latestPage);
});
