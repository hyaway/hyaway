// Copyright 2026 hyAway contributors
// SPDX-License-Identifier: Apache-2.0
// @vitest-environment jsdom

import { afterEach, expect, test, vi } from "vitest";
import { getPlayerMenuSideOffset } from "./player-menu-position";

afterEach(() => {
  document.body.replaceChildren();
  vi.restoreAllMocks();
});

test("positions the menu above its player's seek bar", () => {
  document.body.innerHTML =
    '<div class="media-skin"><span></span><div class="media-time-slider"></div></div>';
  const anchor = document.querySelector("span")!;
  const timeline = document.querySelector(".media-time-slider")!;
  vi.spyOn(anchor, "getBoundingClientRect").mockReturnValue(
    new DOMRect(0, 60, 36, 36),
  );
  vi.spyOn(timeline, "getBoundingClientRect").mockReturnValue(
    new DOMRect(0, 30, 200, 20),
  );
  expect(getPlayerMenuSideOffset(anchor)).toBe(34);
});

test("uses the trigger when the player has no timeline", () => {
  expect(getPlayerMenuSideOffset(null)).toBe(0);
  expect(getPlayerMenuSideOffset(document.createElement("span"))).toBe(0);
});
