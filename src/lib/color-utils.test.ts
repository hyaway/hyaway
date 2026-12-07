// Copyright 2026 hyAway contributors
// SPDX-License-Identifier: Apache-2.0

import { describe, expect, it } from "vitest";
import {
  adjustColorForTheme,
  getThemeAdjustedColorFromHex,
} from "./color-utils";

describe("adjustColorForTheme", () => {
  it("preserves warm orange and amber hues in light mode without clipping green to zero", () => {
    const [sr, sg, sb] = adjustColorForTheme([237, 93, 31], "light");
    expect(sr).toBeGreaterThan(sg);
    expect(sg).toBeGreaterThan(30);
    expect(sg).toBeGreaterThan(sb);

    const [ar, ag, ab] = adjustColorForTheme([245, 158, 11], "light");
    expect(ar).toBeGreaterThan(ag);
    expect(ag).toBeGreaterThan(50);
    expect(ag).toBeGreaterThan(ab);
  });

  it("preserves vibrant green and blue channels in light mode", () => {
    const [gr, gg, gb] = adjustColorForTheme([80, 200, 120], "light");
    expect(gg).toBeGreaterThan(gr);
    expect(gg).toBeGreaterThan(gb);
    expect(gg).toBeGreaterThanOrEqual(100);

    const [ur, ug, ub] = adjustColorForTheme([114, 160, 193], "light");
    expect(ub).toBeGreaterThan(ug);
    expect(ub - ur).toBeGreaterThan(100);

    const [nr, ng, nb] = adjustColorForTheme([120, 120, 120], "light");
    expect(Math.max(nr, ng, nb) - Math.min(nr, ng, nb)).toBeLessThanOrEqual(2);

    const [br, bg, bb] = adjustColorForTheme([0, 111, 250], "light");
    expect(bb).toBeGreaterThan(bg);
    expect(bg).toBeGreaterThan(br);
  });

  it("lightens dark colors for dark mode and returns rgb() strings from hex", () => {
    const [r, g, b] = adjustColorForTheme([170, 0, 0], "dark");
    expect(r).toBeGreaterThan(170);
    expect(r).toBeGreaterThan(g);
    expect(r).toBeGreaterThan(b);

    expect(getThemeAdjustedColorFromHex("#50C878", "light")).toMatch(
      /^rgb\(\d+, \d+, \d+\)$/,
    );
    expect(getThemeAdjustedColorFromHex(undefined, "light")).toBeUndefined();
  });
});
