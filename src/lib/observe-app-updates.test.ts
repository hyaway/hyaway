// Copyright 2026 hyAway contributors
// SPDX-License-Identifier: Apache-2.0
// @vitest-environment jsdom

import { afterEach, expect, it, vi } from "vitest";
import { observeAppUpdates } from "./observe-app-updates";

afterEach(() => {
  vi.unstubAllGlobals();
});

it("keeps update availability across navigation without checking the server", async () => {
  const active = Object.assign(new EventTarget(), { state: "activated" });
  const registration = Object.assign(new EventTarget(), {
    active,
    update: vi.fn(),
  });
  const container = Object.assign(new EventTarget(), {
    getRegistration: () => Promise.resolve(registration),
  });
  vi.stubGlobal("navigator", { serviceWorker: container });
  const home = new AbortController();
  const settings = new AbortController();
  const onHome = vi.fn();
  const onSettings = vi.fn();
  observeAppUpdates(home.signal, onHome);
  await Promise.resolve();
  expect(onHome).toHaveBeenLastCalledWith("ready", false, active);
  registration.active = Object.assign(new EventTarget(), {
    state: "activated",
  });
  container.dispatchEvent(new Event("controllerchange"));
  expect(onHome).toHaveBeenLastCalledWith("ready", true, active);
  home.abort();
  observeAppUpdates(settings.signal, onSettings);
  await Promise.resolve();
  expect(onSettings).toHaveBeenLastCalledWith("ready", true, active);
  expect(registration.update).not.toHaveBeenCalled();
  settings.abort();
});
