// Copyright 2026 hyAway contributors
// SPDX-License-Identifier: Apache-2.0
// @vitest-environment jsdom

import {
  act,
  cleanup,
  fireEvent,
  render,
  screen,
} from "@testing-library/react";
import { afterEach, beforeEach, expect, test, vi } from "vitest";
import { MediaZoomButton } from "./media-zoom-button";
import type { ReactNode } from "react";

const container = document.createElement("div");
let resize: () => void;
vi.mock("@videojs/react", () => ({ useContainer: () => container }));
vi.mock("@/components/videojs/video/shared/tooltip", () => ({
  ButtonTooltip: ({ children }: { children: ReactNode }) => children,
}));
beforeEach(() => {
  vi.spyOn(container, "getBoundingClientRect").mockReturnValue(
    new DOMRect(0, 0, 1280, 720),
  );
  vi.stubGlobal(
    "ResizeObserver",
    class {
      constructor(callback: () => void) {
        resize = callback;
      }
      observe() {}
      disconnect() {}
    },
  );
});
afterEach(() => {
  cleanup();
  vi.restoreAllMocks();
  vi.unstubAllGlobals();
});

test("tracks resize eligibility without changing the fit preference", () => {
  const toggle = vi.fn();
  const { rerender } = render(
    <MediaZoomButton
      zoomFill={false}
      onToggle={toggle}
      naturalWidth={640}
      naturalHeight={360}
    />,
  );
  fireEvent.click(screen.getByRole("button", { name: "Fit to viewer" }));
  expect(toggle).toHaveBeenCalledOnce();
  rerender(
    <MediaZoomButton
      zoomFill
      onToggle={toggle}
      naturalWidth={640}
      naturalHeight={360}
    />,
  );
  expect(
    screen
      .getByRole("button", { name: "Use natural size" })
      .getAttribute("aria-pressed"),
  ).toBe("true");
  vi.mocked(container.getBoundingClientRect).mockReturnValue(
    new DOMRect(0, 0, 640, 720),
  );
  act(() => resize());
  expect(screen.queryByRole("button")).toBeNull();
  expect(toggle).toHaveBeenCalledOnce();
});
test.each([undefined, 0, -1])(
  "hides sizing until dimensions are valid (%s)",
  (width) => {
    render(
      <MediaZoomButton
        zoomFill={false}
        onToggle={vi.fn()}
        naturalWidth={width}
        naturalHeight={360}
      />,
    );
    expect(screen.queryByRole("button")).toBeNull();
  },
);
