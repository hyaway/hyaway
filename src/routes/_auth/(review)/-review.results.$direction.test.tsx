// Copyright 2026 hyAway contributors
// SPDX-License-Identifier: Apache-2.0
// @vitest-environment jsdom

import { act, cleanup, renderHook } from "@testing-library/react";
import { QueryClient } from "@tanstack/react-query";
import { afterEach, beforeEach, expect, test, vi } from "vitest";
import { Route } from "./review.results.$direction";
import type { QueryClient as QueryClientType } from "@tanstack/react-query";
import type * as Router from "@tanstack/react-router";
import { ServiceType } from "@/integrations/hydrus-api/models";
import { useReviewSettingsActions } from "@/stores/review-settings-store";
import { useReviewQueueActions } from "@/stores/review-queue-store";

type LoaderArgs = {
  params: { direction: string };
  location: { pathname: string };
  context: { queryClient: QueryClientType };
};
const capture = vi.hoisted(() =>
  vi.fn<
    (options: {
      beforeLoad: (args: LoaderArgs) => { getTitle: () => string };
    }) => void
  >(),
);
vi.mock("@tanstack/react-router", async (original) => ({
  ...(await original<typeof Router>()),
  Outlet: () => <div data-testid="outlet" />,
  Navigate: () => <div data-testid="redirect-review" />,
  createFileRoute: () => (options: Parameters<typeof capture>[0]) => {
    capture(options);
    return { options };
  },
  redirect: (options: { to: string; hash?: string }) => ({
    redirect: options.to,
    hash: options.hash,
  }),
}));

let actions: ReturnType<typeof useReviewSettingsActions>;
vi.setConfig({ testTimeout: 2000, hookTimeout: 2000 });
let queueActions: ReturnType<typeof useReviewQueueActions>;
let queryClient: QueryClient;
const registeredOptions = capture.mock.calls[0]?.[0];
beforeEach(async () => {
  queryClient = new QueryClient();
  actions = renderHook(useReviewSettingsActions).result.current;
  queueActions = renderHook(useReviewQueueActions).result.current;
  act(() => {
    actions.resetBindings();
    queueActions.setQueue([42]);
    queueActions.recordAction({
      fileId: 42,
      direction: "left",
      fileAction: "skip",
      restore: { fileState: null },
    });
  });
  const Component = Route.options.component;
  if (
    Component &&
    "preload" in Component &&
    typeof Component.preload === "function"
  )
    await Component.preload();
});
afterEach(() => {
  cleanup();
  act(() => {
    actions.resetBindings();
    queueActions.clearQueue();
  });
  queryClient.clear();
});
function load(direction: string, pathname = `/review/results/${direction}/42`) {
  const options = registeredOptions;
  return options.beforeLoad({
    params: { direction },
    location: { pathname },
    context: { queryClient },
  });
}

test.each([
  { direction: "left", action: "archive", expected: "Archive" },
  { direction: "right", action: "trash", expected: "Trash" },
] as const)(
  "labels $direction from its configured $action action",
  ({ direction, action, expected }) => {
    act(() => actions.setBinding(direction, { fileAction: action }));
    expect(load(direction).getTitle()).toBe(expected);
  },
);

test("uses the same custom action/service label as the completion screen", () => {
  queryClient.setQueryData(["getServices"], {
    services: {
      tags: {
        name: "My tags",
        type: ServiceType.LOCAL_TAG_DOMAIN,
        type_pretty: "local tags",
      },
    },
  });
  act(() =>
    actions.setBinding("left", {
      fileAction: "archive",
      secondaryActions: [
        {
          id: "tag-1",
          actionType: "tag",
          type: "add",
          serviceKey: "tags",
          tag: "reviewed",
        },
      ],
    }),
  );
  expect(load("left").getTitle()).toBe("Archive · +reviewed");
});

test("reads binding changes when the breadcrumb title is evaluated", () => {
  const { getTitle } = load("left");
  act(() => actions.setBinding("left", { fileAction: "skip" }));
  expect(getTitle()).toBe("Skip");
});

test("adds direction only to matching labels among groups present in the results", () => {
  act(() => {
    actions.setBinding("left", { fileAction: "skip" });
    actions.setBinding("up", { fileAction: "skip" });
    actions.setBinding("right", { fileAction: "archive" });
  });
  // Up is configured identically but has no result files yet.
  expect(load("left").getTitle()).toBe("Skip");
  act(() => {
    queueActions.setQueue([42, 43, 44]);
    for (const [fileId, direction] of [
      [42, "left"],
      [43, "up"],
      [44, "right"],
    ] as const) {
      queueActions.recordAction({
        fileId,
        direction,
        fileAction: "skip",
        restore: { fileState: null },
      });
    }
  });
  expect(load("left").getTitle()).toBe("Left skip");
  expect(load("up").getTitle()).toBe("Up skip");
  expect(load("right").getTitle()).toBe("Archive");
});

test.each(["/review/results/left", "/review/results/left/"])(
  "returns to completion when the group breadcrumb is opened (%s)",
  (pathname) =>
    expect(() => load("left", pathname)).toThrow(
      expect.objectContaining({
        redirect: "/review/results",
        hash: "review-left",
      }),
    ),
);

test("handles invalid direction labels without reading a nonexistent binding", () => {
  expect(load("unknown").getTitle()).toBe("Review results");
});
