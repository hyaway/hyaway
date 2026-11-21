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
import { afterEach, expect, test, vi } from "vitest";
import { VidstackZoomButton } from "./vidstack-zoom-button";
import { VidstackTheaterButton } from "./vidstack-theater-button";
import type * as Vidstack from "@vidstack/react";

vi.mock("@vidstack/react", async (importOriginal) => ({
  ...(await importOriginal<typeof Vidstack>()),
  useMediaPlayer: () => null,
  useMediaState: () => false,
}));

afterEach(cleanup);

test.each(["zoom", "theater"] as const)(
  "%s activates on touch even when its tooltip suppresses the compatibility click",
  async (control) => {
    const toggle = vi.fn();
    render(
      control === "zoom" ? (
        <VidstackZoomButton zoomFill={false} onToggle={toggle} />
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
        <VidstackZoomButton zoomFill={false} onToggle={toggle} />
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
