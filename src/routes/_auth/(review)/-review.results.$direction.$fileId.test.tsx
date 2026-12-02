// Copyright 2026 hyAway contributors
// SPDX-License-Identifier: Apache-2.0
// @vitest-environment jsdom

import {
  act,
  cleanup,
  fireEvent,
  render,
  renderHook,
} from "@testing-library/react";
import { afterEach, beforeEach, expect, test, vi } from "vitest";
import {
  useReviewQueueActions,
  useReviewQueueHistory,
} from "@/stores/review-queue-store";
import { Route } from "./review.results.$direction.$fileId";
import type { ComponentProps } from "react";
import type * as Router from "@tanstack/react-router";
import type { FileDetail } from "@/components/file-detail/file-detail";

const { params, navigate, detail } = vi.hoisted(() => ({
  params: { direction: "left", fileId: "43" },
  navigate: vi.fn(),
  detail: vi.fn<(props: ComponentProps<typeof FileDetail>) => void>(),
}));
vi.mock("@tanstack/react-router", async (original) => ({
  ...(await original<typeof Router>()),
  createFileRoute: () => (options: { component: () => React.ReactNode }) => ({
    options,
    useParams: () => params,
  }),
  useNavigate: () => navigate,
}));
vi.mock("@/components/file-detail/file-detail", () => ({
  FileDetail: (props: ComponentProps<typeof FileDetail>) => {
    detail(props);
    return <div data-testid="detail" />;
  },
}));
vi.mock("@/hooks/use-url-with-api-key", () => ({
  usePrefetchFileImage: vi.fn(),
}));
vi.mock("@/integrations/hydrus-api/queries/manage-files", () => ({
  useGetSingleFileMetadata: () => ({ data: undefined }),
  useInfiniteGetFilesMetadata: () => ({ data: undefined }),
}));
vi.mock("@/integrations/hydrus-api/queries/services", () => ({
  useAllKnownTagsServiceQuery: () => ({ data: undefined }),
}));

vi.setConfig({ testTimeout: 2000, hookTimeout: 2000 });
let actions: ReturnType<typeof useReviewQueueActions>;
beforeEach(async () => {
  navigate.mockClear();
  detail.mockClear();
  params.direction = "left";
  params.fileId = "43";
  actions = renderHook(useReviewQueueActions).result.current;
  act(() => {
    actions.setQueue([42, 99, 43, 44]);
    for (const [fileId, direction] of [
      [42, "left"],
      [99, "right"],
      [43, "left"],
      [44, "left"],
    ] as const) {
      actions.recordAction({
        fileId,
        direction,
        fileAction: "skip",
        restore: { fileState: "inbox" },
      });
    }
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
  act(() => actions.clearQueue());
  vi.restoreAllMocks();
  vi.unstubAllGlobals();
});
function latest() {
  const props = detail.mock.calls.at(-1)?.[0];
  if (!props?.imageNavigation || !props.prependActions)
    throw new Error("Contextual file viewer was not rendered");
  return props;
}
function Page() {
  const Component = Route.options.component;
  if (!Component) throw new Error("Result viewer component missing");
  return <Component />;
}

test("navigates only the selected decision group in review order through footer and swipe surfaces", async () => {
  render(<Page />);
  const props = latest();
  expect(props.fileId).toBe(43);
  expect(props.imageNavigation?.previous?.fileId).toBe(42);
  expect(props.imageNavigation?.next?.fileId).toBe(44);
  expect(props.imageNavigation?.getAdjacent?.(42, "next")?.fileId).toBe(43);
  props.prependActions?.[0].onClick();
  expect(navigate).toHaveBeenLastCalledWith({
    to: "/review/results/$direction/$fileId",
    params: { direction: "left", fileId: "42" },
    replace: true,
  });
  await props.imageNavigation?.navigate(44);
  expect(navigate).toHaveBeenLastCalledWith({
    to: "/review/results/$direction/$fileId",
    params: { direction: "left", fileId: "44" },
    replace: true,
  });
  expect(
    renderHook(useReviewQueueHistory).result.current.map(
      (entry) => entry.fileId,
    ),
  ).toEqual([42, 99, 43, 44]);
});

test.each(["42", "44"])(
  "disables navigation at group boundaries for %s",
  (fileId) => {
    params.fileId = fileId;
    render(<Page />);
    expect(latest().prependActions?.[fileId === "42" ? 0 : 1].disabled).toBe(
      true,
    );
  },
);

test.each(["expired", "replaced", "wrong-group", "invalid-direction"])(
  "falls back to the standalone file when group context is %s",
  (reason) => {
    if (reason === "expired") act(() => actions.clearQueue());
    if (reason === "replaced") act(() => actions.setQueue([100]));
    if (reason === "wrong-group") params.direction = "right";
    if (reason === "invalid-direction") params.direction = "unknown";
    render(<Page />);
    expect(detail).not.toHaveBeenCalled();
    expect(navigate).toHaveBeenCalledWith({
      to: "/file/$fileId",
      params: { fileId: "43" },
      replace: true,
    });
  },
);

test("uses group context for keyboard previous/next without changing Review decisions", () => {
  let callback: FrameRequestCallback | undefined;
  vi.stubGlobal("requestAnimationFrame", (next: FrameRequestCallback) => {
    callback = next;
    return 1;
  });
  vi.stubGlobal("cancelAnimationFrame", vi.fn());
  render(<Page />);
  fireEvent.keyDown(window, { key: "]" });
  act(() => callback?.(performance.now()));
  expect(navigate).toHaveBeenCalledWith({
    to: "/review/results/$direction/$fileId",
    params: { direction: "left", fileId: "44" },
    replace: true,
  });
  expect(renderHook(useReviewQueueHistory).result.current).toHaveLength(4);
});

test("removes the context if a new review replaces it while the viewer is open", () => {
  render(<Page />);
  act(() => actions.setQueue([100]));
  expect(navigate).toHaveBeenCalledWith({
    to: "/file/$fileId",
    params: { fileId: "43" },
    replace: true,
  });
});
