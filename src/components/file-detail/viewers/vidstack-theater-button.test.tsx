// Copyright 2026 hyAway contributors
// SPDX-License-Identifier: Apache-2.0
// @vitest-environment jsdom

import {
  act,
  cleanup,
  fireEvent,
  render,
  screen,
  waitFor,
} from "@testing-library/react";
import { afterEach, beforeEach, expect, test, vi } from "vitest";
import { VidstackTheaterButton } from "./vidstack-theater-button";
import type { ReactNode } from "react";

const mocks = vi.hoisted(() => ({
  exitFullscreen: vi.fn<() => Promise<void>>(),
  error: vi.fn(),
  fullscreen: false,
}));
vi.mock("sonner", () => ({ toast: { error: mocks.error } }));
vi.mock("@vidstack/react", () => ({
  useMediaPlayer: () => ({ exitFullscreen: mocks.exitFullscreen }),
  useMediaState: () => mocks.fullscreen,
  Tooltip: {
    Root: ({ children }: { children: ReactNode }) => children,
    Trigger: ({ children }: { children: ReactNode }) => children,
    Content: () => null,
  },
}));
beforeEach(() => {
  vi.clearAllMocks();
  mocks.fullscreen = false;
});
afterEach(cleanup);

test("toggles theater directly when not in native fullscreen", () => {
  const toggle = vi.fn();
  render(<VidstackTheaterButton isTheater onToggle={toggle} />);
  fireEvent.click(screen.getByRole("button", { name: "Exit theater mode" }));
  expect(toggle).toHaveBeenCalledOnce();
  expect(mocks.exitFullscreen).not.toHaveBeenCalled();
});

test("waits for native fullscreen to exit before toggling theater", async () => {
  mocks.fullscreen = true;
  let exit = () => {};
  mocks.exitFullscreen.mockImplementation(
    () =>
      new Promise<void>((resolve) => {
        exit = resolve;
      }),
  );
  const toggle = vi.fn();
  render(<VidstackTheaterButton isTheater={false} onToggle={toggle} />);
  fireEvent.click(screen.getByRole("button", { name: "Enter theater mode" }));
  expect(mocks.exitFullscreen).toHaveBeenCalledOnce();
  expect(toggle).not.toHaveBeenCalled();
  await act(() => Promise.resolve(exit()));
  expect(toggle).toHaveBeenCalledOnce();
});

test("reports fullscreen exit errors without changing theater mode", async () => {
  mocks.fullscreen = true;
  mocks.exitFullscreen.mockRejectedValue(new Error("Fullscreen denied"));
  const toggle = vi.fn();
  render(<VidstackTheaterButton isTheater={false} onToggle={toggle} />);
  fireEvent.click(screen.getByRole("button", { name: "Enter theater mode" }));
  await waitFor(() =>
    expect(mocks.error).toHaveBeenCalledWith("Could not exit fullscreen", {
      description: "Fullscreen denied",
    }),
  );
  expect(toggle).not.toHaveBeenCalled();
});
