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
import { afterEach, expect, it, vi } from "vitest";
import { AppUpdates } from "./app-updates";

afterEach(() => {
  cleanup();
  vi.useRealTimers();
  vi.restoreAllMocks();
  vi.unstubAllGlobals();
});

function showSettings(
  overrides: Partial<{
    active: EventTarget | null;
    installing: EventTarget;
    waiting: EventTarget;
    update: () => Promise<void>;
  }> = {},
) {
  const registration = Object.assign(new EventTarget(), {
    active: Object.assign(new EventTarget(), { state: "activated" }),
    ...overrides,
  });
  vi.stubGlobal("navigator", {
    serviceWorker: Object.assign(new EventTarget(), {
      getRegistration: () => Promise.resolve(registration),
    }),
  });
  render(<AppUpdates />);
  return registration;
}

it("follows initial installation through activation", async () => {
  const worker = Object.assign(new EventTarget(), { state: "installing" });
  const registration = showSettings({ active: null, installing: worker });
  expect(screen.getByText("Preparing offline access…")).toBeDefined();
  await act(async () => {
    await Promise.resolve();
    registration.installing = undefined;
    registration.active = worker;
    worker.state = "activated";
    worker.dispatchEvent(new Event("statechange"));
  });
  expect(screen.getByText("Available offline")).toBeDefined();
});

it("shows when the browser cannot provide offline access", () => {
  vi.stubGlobal("navigator", {});
  render(<AppUpdates />);
  expect(screen.getByText("Offline access unavailable")).toBeDefined();
  expect(screen.queryByRole("button")).toBeNull();
});

it("retries a failed registration and tracks the replacement through activation", async () => {
  vi.spyOn(console, "error").mockImplementation(() => {});
  const worker = Object.assign(new EventTarget(), { state: "installing" });
  const registration = Object.assign(new EventTarget(), {
    installing: worker,
    active: null as EventTarget | null,
  });
  const register = vi
    .fn()
    .mockRejectedValueOnce(new Error("Offline"))
    .mockResolvedValueOnce(registration);
  vi.stubGlobal("navigator", {
    serviceWorker: Object.assign(new EventTarget(), {
      getRegistration: () => Promise.resolve(undefined),
      ready: new Promise(() => {}),
      register,
    }),
  });
  vi.useFakeTimers();
  render(<AppUpdates />);
  await act(() => vi.advanceTimersByTimeAsync(10000));
  const retry = () =>
    fireEvent.click(screen.getByRole("button", { name: "Retry" }));
  retry();
  await act(() => vi.advanceTimersByTimeAsync(0));
  expect(screen.getByText("Offline access unavailable")).toBeDefined();
  retry();
  await act(() => vi.advanceTimersByTimeAsync(0));
  expect(register).toHaveBeenCalledTimes(2);
  expect(screen.getByText("Preparing offline access…")).toBeDefined();
  act(() => {
    registration.active = worker;
    worker.state = "activated";
    worker.dispatchEvent(new Event("statechange"));
  });
  await act(() => vi.advanceTimersByTimeAsync(30000));
  expect(screen.getByText("Available offline")).toBeDefined();
});

it("offers a background update without hiding offline readiness", async () => {
  const registration = showSettings();
  await screen.findByText("Available offline");
  const worker = new EventTarget();
  act(() => {
    registration.installing = worker;
    registration.dispatchEvent(new Event("updatefound"));
    registration.installing = undefined;
    registration.waiting = worker;
    worker.dispatchEvent(new Event("statechange"));
  });
  expect(
    screen.getByRole("button", { name: "Update and reload" }),
  ).toBeDefined();
  expect(screen.getByRole("status").textContent).toBe("Available offline");
});

it("checks the app host before reporting the current version", async () => {
  const update = vi.fn().mockResolvedValue(undefined);
  showSettings({ update });
  fireEvent.click(
    await screen.findByRole("button", { name: "Check for updates" }),
  );
  expect(await screen.findByText("Up to date")).toBeDefined();
  expect(update).toHaveBeenCalledOnce();
});

it.each(["Up to date", "Update check failed. Try again."])(
  "clears %s three seconds after the latest check",
  async (message) => {
    vi.spyOn(console, "error").mockImplementation(() => {});
    const update = vi.fn();
    if (message === "Up to date") update.mockResolvedValue(undefined);
    else update.mockRejectedValue(new Error("Offline"));
    showSettings({ update });
    const button = await screen.findByRole("button", {
      name: "Check for updates",
    });
    vi.useFakeTimers();
    fireEvent.click(button);
    await act(() => vi.advanceTimersByTimeAsync(2000));
    fireEvent.click(button);
    await act(() => vi.advanceTimersByTimeAsync(2999));
    expect(screen.getByText(message)).toBeDefined();
    await act(() => vi.advanceTimersByTimeAsync(1));
    expect(screen.queryByText(message)).toBeNull();
    expect(button.textContent).toBe("Check for updates");
  },
);

it("offers an already downloaded update without contacting the host or applying it", async () => {
  const postMessage = vi.fn();
  const update = vi.fn();
  showSettings({
    waiting: Object.assign(new EventTarget(), { postMessage }),
    update,
  });
  expect(
    await screen.findByRole("button", { name: "Update and reload" }),
  ).toBeDefined();
  expect(update).not.toHaveBeenCalled();
  expect(postMessage).not.toHaveBeenCalled();
});

it("allows retry after a failed offline check", async () => {
  vi.spyOn(console, "error").mockImplementation(() => {});
  const update = vi
    .fn()
    .mockRejectedValueOnce(new TypeError("Offline"))
    .mockResolvedValue(undefined);
  showSettings({ update });
  fireEvent.click(
    await screen.findByRole("button", { name: "Check for updates" }),
  );
  await screen.findByText("Update check failed. Try again.");
  const retry = screen.getByRole("button", { name: "Check for updates" });
  expect(screen.getByRole("status").textContent).toBe("Available offline");
  fireEvent.click(retry);
  expect(await screen.findByText("Up to date")).toBeDefined();
  expect(screen.getByRole("status").textContent).toBe("Available offline");
});

it("allows retry when activation stalls and ignores duplicate clicks", async () => {
  vi.spyOn(console, "error").mockImplementation(() => {});
  const worker = Object.assign(new EventTarget(), {
    state: "installed",
    postMessage: vi.fn(),
  });
  const registration = showSettings({ waiting: worker });
  const button = await screen.findByRole("button", {
    name: "Update and reload",
  });
  vi.useFakeTimers();
  fireEvent.click(button);
  fireEvent.click(button);
  await act(() => vi.advanceTimersByTimeAsync(0));
  expect(worker.postMessage).toHaveBeenCalledOnce();
  act(() => {
    registration.waiting = undefined;
    registration.active = worker;
    worker.state = "activating";
    worker.dispatchEvent(new Event("statechange"));
  });
  await act(() => vi.advanceTimersByTimeAsync(30000));
  expect(screen.getByText("Reload failed. Try again.")).toBeDefined();
  expect(button.textContent).toBe("Update and reload");
  act(() => {
    worker.state = "activated";
    worker.dispatchEvent(new Event("statechange"));
  });
  expect(
    screen.getByRole("button", { name: "Update and reload" }),
  ).toBeDefined();
});

it("does not let a late check overwrite a newer update", async () => {
  vi.spyOn(console, "error").mockImplementation(() => {});
  let rejectCheck!: (error: Error) => void;
  const update = () =>
    new Promise<void>((_, reject) => {
      rejectCheck = reject;
    });
  const registration = showSettings({ update });
  const button = await screen.findByRole("button", {
    name: "Check for updates",
  });
  vi.useFakeTimers();
  fireEvent.click(button);
  await act(() => vi.advanceTimersByTimeAsync(299));
  expect(screen.queryByText("Checking for updates…")).toBeNull();
  await act(() => vi.advanceTimersByTimeAsync(1));
  expect(screen.getByText("Checking for updates…")).toBeDefined();
  expect(button.textContent).toBe("Check for updates");
  await act(() => vi.advanceTimersByTimeAsync(29700));
  expect(screen.getByText("Update check failed. Try again.")).toBeDefined();
  await act(async () => {
    registration.waiting = new EventTarget();
    registration.dispatchEvent(new Event("updatefound"));
    rejectCheck(new Error("Old check failed"));
    await vi.advanceTimersByTimeAsync(5000);
  });
  expect(
    screen.getByRole("button", { name: "Update and reload" }),
  ).toBeDefined();
});
