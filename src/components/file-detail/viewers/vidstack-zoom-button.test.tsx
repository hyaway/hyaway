// Copyright 2026 hyAway contributors
// SPDX-License-Identifier: Apache-2.0
// @vitest-environment jsdom

import {
  cleanup,
  fireEvent,
  render,
  screen,
  waitFor,
} from "@testing-library/react";
import { afterEach, beforeEach, expect, test, vi } from "vitest";
import { VidstackZoomButton } from "./vidstack-zoom-button";
import { VidstackTheaterButton } from "./vidstack-theater-button";
import type * as Vidstack from "@vidstack/react";

const dimensions = vi.hoisted(() => ({ width: 1280, height: 720 }));

vi.mock("@vidstack/react", async (importOriginal) => ({
  ...(await importOriginal<typeof Vidstack>()),
  useMediaPlayer: () => null,
  useMediaState: (key: string) =>
    key === "width"
      ? dimensions.width
      : key === "height"
        ? dimensions.height
        : false,
}));

beforeEach(() => {
  dimensions.width = 1280;
  dimensions.height = 720;
});
afterEach(cleanup);

test.each(["zoom", "theater"] as const)(
  "%s activates on touch even when its tooltip suppresses the compatibility click",
  async (control) => {
    const toggle = vi.fn();
    render(
      control === "zoom" ? (
        <VidstackZoomButton
          zoomFill={false}
          onToggle={toggle}
          naturalWidth={640}
          naturalHeight={360}
        />
      ) : (
        <VidstackTheaterButton isTheater={false} onToggle={toggle} />
      ),
    );

    const button = screen.getByRole("button");
    await waitFor(() => {
      const start = new Event("touchstart", {
        bubbles: true,
        cancelable: true,
      });
      fireEvent(button, start);
      expect(start.defaultPrevented).toBe(true);
    });
    const release = new Event("pointerup", { bubbles: true });
    Object.defineProperty(release, "button", { value: 0 });
    fireEvent(button, release);
    expect(toggle).toHaveBeenCalledOnce();
  },
);

test.each(["zoom", "theater"] as const)(
  "%s activates once for a mouse press and still accepts keyboard clicks",
  (control) => {
    const toggle = vi.fn();
    render(
      control === "zoom" ? (
        <VidstackZoomButton
          zoomFill={false}
          onToggle={toggle}
          naturalWidth={640}
          naturalHeight={360}
        />
      ) : (
        <VidstackTheaterButton isTheater={false} onToggle={toggle} />
      ),
    );

    const button = screen.getByRole("button");
    const release = new Event("pointerup", { bubbles: true });
    Object.defineProperty(release, "button", { value: 0 });
    fireEvent(button, release);
    fireEvent.click(button, { detail: 1 });
    expect(toggle).toHaveBeenCalledOnce();
    fireEvent.click(button, { detail: 0 });
    expect(toggle).toHaveBeenCalledTimes(2);
  },
);

test.each([
  [640, 360],
  [320, 900],
  [1200, 200],
  [640, 900],
  [1200, 360],
])(
  "hides sizing when fitting does not upscale the video (%i x %i viewer)",
  (width, height) => {
    dimensions.width = width;
    dimensions.height = height;
    const view = render(
      <VidstackZoomButton
        zoomFill={false}
        onToggle={vi.fn()}
        naturalWidth={640}
        naturalHeight={360}
      />,
    );
    expect(screen.queryByRole("button")).toBeNull();
    view.rerender(
      <VidstackZoomButton
        zoomFill
        onToggle={vi.fn()}
        naturalWidth={640}
        naturalHeight={360}
      />,
    );
    expect(screen.queryByRole("button")).toBeNull();
  },
);

test("responds to viewer resizing and updated video dimensions without changing the sizing preference", () => {
  dimensions.width = 320;
  dimensions.height = 640;
  const toggle = vi.fn();
  const view = render(
    <VidstackZoomButton
      zoomFill={false}
      onToggle={toggle}
      naturalWidth={640}
      naturalHeight={360}
    />,
  );
  expect(screen.queryByRole("button")).toBeNull();
  dimensions.width = 960;
  view.rerender(
    <VidstackZoomButton
      zoomFill={false}
      onToggle={toggle}
      naturalWidth={640}
      naturalHeight={360}
    />,
  );
  expect(screen.getByRole("button", { name: "Fit to viewer" })).toBeTruthy();
  view.rerender(
    <VidstackZoomButton
      zoomFill
      onToggle={toggle}
      naturalWidth={640}
      naturalHeight={360}
    />,
  );
  expect(screen.getByRole("button", { name: "Use natural size" })).toBeTruthy();
  dimensions.height = 360;
  view.rerender(
    <VidstackZoomButton
      zoomFill
      onToggle={toggle}
      naturalWidth={640}
      naturalHeight={360}
    />,
  );
  expect(screen.queryByRole("button")).toBeNull();
  view.rerender(
    <VidstackZoomButton
      zoomFill
      onToggle={toggle}
      naturalWidth={320}
      naturalHeight={180}
    />,
  );
  expect(screen.getByRole("button", { name: "Use natural size" })).toBeTruthy();
  expect(toggle).not.toHaveBeenCalled();
});

test.each([undefined, 0])(
  "hides sizing until natural dimensions are known (%s)",
  (width) => {
    render(
      <VidstackZoomButton
        zoomFill={false}
        onToggle={vi.fn()}
        naturalWidth={width}
        naturalHeight={360}
      />,
    );
    expect(screen.queryByRole("button")).toBeNull();
  },
);
