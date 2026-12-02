// Copyright 2026 hyAway contributors
// SPDX-License-Identifier: Apache-2.0
// @vitest-environment jsdom

import {
  act,
  cleanup,
  fireEvent,
  render,
  renderHook,
  screen,
} from "@testing-library/react";
import { afterEach, beforeEach, expect, test, vi } from "vitest";
import {
  getReviewQueueIsComplete,
  useReviewQueueActions,
  useReviewQueueFileIds,
  useReviewQueueHistory,
} from "@/stores/review-queue-store";
import { useReviewActions } from "@/hooks/use-review-actions";
import { Route } from "./review.results.$direction.index";
import type * as Router from "@tanstack/react-router";
import type { ComponentProps } from "react";
import type { ThumbnailGallery } from "@/components/thumbnail-gallery/thumbnail-gallery";

const state = vi.hoisted(() => ({
  direction: "left",
  sourceIds: [] as Array<number>,
  navigate: vi.fn(),
}));
vi.mock("@tanstack/react-router", async (original) => ({
  ...(await original<typeof Router>()),
  useNavigate: () => state.navigate,
  Link: ({ to }: { to: string }) => <a data-testid="back" data-route={to} />,
  createFileRoute: () => (options: { component: () => React.ReactNode }) => ({
    options,
    useParams: () => ({ direction: state.direction }),
    useRouteContext: () => ({ getTitle: () => "Archive" }),
  }),
}));
vi.mock("@/components/thumbnail-gallery/use-thumbnail-gallery-model", () => ({
  useThumbnailGalleryModel: ({ fileIds }: { fileIds: Array<number> }) => {
    state.sourceIds = fileIds;
    return {
      state: {
        sourceFileIds: fileIds,
        visibleFileIds: fileIds,
        hiddenLabel: "",
        view: { reviewFileIds: fileIds },
      },
      meta: {},
    };
  },
}));
vi.mock("@/components/thumbnail-gallery/thumbnail-gallery", () => ({
  ThumbnailGallery: ({
    getFileLink,
  }: ComponentProps<typeof ThumbnailGallery>) => (
    <div data-testid="gallery">
      {state.sourceIds.map((id) => {
        const link = getFileLink?.(id);
        return (
          <a
            key={id}
            data-testid={`file-${id}`}
            data-route={link?.to}
            data-params={JSON.stringify(link?.params)}
          >
            File {id}
          </a>
        );
      })}
    </div>
  ),
}));
vi.mock(
  "@/components/thumbnail-gallery/thumbnail-gallery-floating-footer",
  () => ({
    ThumbnailGalleryFloatingFooter: () => {
      const actions = useReviewActions();
      return (
        <div>
          {actions.map((action) => (
            <button key={action.id} onClick={action.onClick}>
              {action.label}
            </button>
          ))}
        </div>
      );
    },
  }),
);
vi.mock(
  "@/components/thumbnail-gallery/thumbnail-gallery-display-settings-popover",
  () => ({
    ThumbnailGalleryDisplaySettingsPopover: () => null,
  }),
);
vi.mock("@/components/page-shell/page-header-actions", () => ({
  PageHeaderActions: () => null,
}));
vi.mock("@/components/ui-primitives/button", () => ({
  Button: ({
    render: element,
    children,
  }: {
    render: React.ReactNode;
    children: React.ReactNode;
  }) => (
    <>
      {element}
      {children}
    </>
  ),
}));

vi.setConfig({ testTimeout: 2000, hookTimeout: 2000 });
let actions: ReturnType<typeof useReviewQueueActions>;
beforeEach(async () => {
  state.direction = "left";
  state.navigate.mockClear();
  actions = renderHook(useReviewQueueActions).result.current;
  act(() => {
    actions.setQueue([42, 99, 43]);
    for (const [fileId, direction] of [
      [42, "left"],
      [99, "right"],
      [43, "left"],
    ] as const) {
      actions.recordAction({
        fileId,
        direction,
        fileAction: "skip",
        restore: { fileState: null },
      });
    }
  });
  const component = Route.options.component;
  if (
    component &&
    "preload" in component &&
    typeof component.preload === "function"
  )
    await component.preload();
});
afterEach(() => {
  cleanup();
  actions.clearQueue();
});
function Page() {
  const Component = Route.options.component;
  if (!Component) throw new Error("Group gallery component missing");
  return <Component />;
}
test("uses exactly the group's ordered files and contextual viewer links", () => {
  render(<Page />);
  expect(
    screen.getByRole("heading", { name: "Archive (2 files)" }),
  ).toBeTruthy();
  expect(state.sourceIds).toEqual([42, 43]);
  expect(screen.queryByTestId("file-99")).toBeNull();
  const link = screen.getByTestId("file-43");
  expect(link.getAttribute("data-route")).toBe(
    "/review/results/$direction/$fileId",
  );
  expect(JSON.parse(link.getAttribute("data-params") ?? "{}")).toEqual({
    direction: "left",
    fileId: "43",
  });
});
test("shows an explicit empty state with a return to Results", () => {
  state.direction = "down";
  render(<Page />);
  expect(screen.getByText("No reviewed files in this group.")).toBeTruthy();
  expect(screen.queryByTestId("gallery")).toBeNull();
  expect(screen.getByTestId("back").getAttribute("data-route")).toBe(
    "/review/results",
  );
});

test("starts a fresh review from exactly the result group's files", () => {
  render(<Page />);
  fireEvent.click(screen.getByRole("button", { name: "Review" }));
  expect(renderHook(useReviewQueueFileIds).result.current).toEqual([42, 43]);
  expect(renderHook(useReviewQueueHistory).result.current).toEqual([]);
  expect(getReviewQueueIsComplete()).toBe(false);
  expect(state.navigate).toHaveBeenCalledWith({ to: "/review" });
});
