// Copyright 2026 hyAway contributors
// SPDX-License-Identifier: Apache-2.0

import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { createPageSlug, formatRelativeTimeCompact } from "./format-utils";
import { DAY_IN_MS, HOUR_IN_MS } from "./time-constants";

describe("formatRelativeTimeCompact", () => {
  afterEach(() => vi.restoreAllMocks());

  it.each([
    [-(HOUR_IN_MS - 1), -59, "minute"],
    [-HOUR_IN_MS, -1, "hour"],
    [-(DAY_IN_MS - 1), -23, "hour"],
    [-DAY_IN_MS, -24, "hour"],
    [-(DAY_IN_MS + 1), -1, "day"],
    [DAY_IN_MS - 1, 23, "hour"],
    [DAY_IN_MS, 24, "hour"],
    [DAY_IN_MS + 1, 1, "day"],
    [HOUR_IN_MS - 1, 59, "minute"],
    [HOUR_IN_MS, 1, "hour"],
    [-(30 * DAY_IN_MS - 1), -29, "day"],
    [-30 * DAY_IN_MS, -1, "month"],
    [30 * DAY_IN_MS - 1, 29, "day"],
    [30 * DAY_IN_MS, 1, "month"],
  ] as const)(
    "selects the expected unit at duration boundaries: %i ms",
    (offset, value, unit) => {
      const now = 1_000_000_000_000;
      vi.spyOn(Date, "now").mockReturnValue(now);
      const formatter = new Intl.RelativeTimeFormat(undefined, {
        numeric: "always",
        style: "narrow",
      });
      expect(formatRelativeTimeCompact(now + offset)).toBe(
        formatter.format(value, unit),
      );
    },
  );

  it.each([
    [0, 0, "minute"],
    [-(59 * 60 * 1000 + 59_000), -59, "minute"],
    [-(2 * 60 * 60 * 1000 + 1), -2, "hour"],
    [-(10 * DAY_IN_MS + 1), -10, "day"],
    [-(31 * DAY_IN_MS + 1), -1, "month"],
    [2 * 60 * 60 * 1000 + 1, 2, "hour"],
    [31 * DAY_IN_MS + 1, 1, "month"],
  ] as const)(
    "does not overstate completed units at an offset of %i ms",
    (offset, value, unit) => {
      const now = 1_000_000_000_000;
      vi.spyOn(Date, "now").mockReturnValue(now);
      const formatter = new Intl.RelativeTimeFormat(undefined, {
        numeric: "always",
        style: "narrow",
      });
      expect(formatRelativeTimeCompact(now + offset)).toBe(
        formatter.format(value, unit),
      );
    },
  );
});

describe("createPageSlug", () => {
  it.each([
    ["My Search", "my-search"],
    ["  Mixed   CASE__Name  ", "mixed-case-name"],
    ["cats.dogs, birds:foxes!? [2026]", "cats-dogs-birds-foxes-2026"],
    ["Caf\u00e9 d\u00e9j\u00e0 vu", "cafe-deja-vu"],
  ])("preserves the URL slug for %j", (name, expectedSlug) => {
    expect(createPageSlug(name, "0123456789abcdef")).toBe(
      `${expectedSlug}-01234567`,
    );
  });

  it("uses only the key suffix for an empty page name", () => {
    expect(createPageSlug("", "0123456789abcdef")).toBe("01234567");
  });

  it("distinguishes pages with the same name using their key prefixes", () => {
    expect(createPageSlug("My Search", "0123456789abcdef")).toBe(
      "my-search-01234567",
    );
    expect(createPageSlug("My Search", "abcdef0123456789")).toBe(
      "my-search-abcdef01",
    );
  });

  it("preserves keys shorter than the suffix length", () => {
    expect(createPageSlug("My Search", "abc")).toBe("my-search-abc");
  });
});

describe("formatDuration", () => {
  const NativeDurationFormat = Intl.DurationFormat;
  const NativeNumberFormat = Intl.NumberFormat;

  beforeEach(() => {
    vi.resetModules();
    vi.spyOn(Intl, "NumberFormat").mockImplementation(
      function (_locales, options) {
        return new NativeNumberFormat("en-US", options);
      },
    );
  });

  afterEach(() => {
    vi.restoreAllMocks();
    vi.unstubAllGlobals();
  });

  describe.each([
    { name: "with native duration formatting", native: true },
    { name: "without the native API", native: false },
  ])("$name", ({ native }) => {
    beforeEach(() => {
      if (native) {
        vi.spyOn(Intl, "DurationFormat").mockImplementation(
          function (_locales, options) {
            return new NativeDurationFormat("en-US", options);
          },
        );
      } else {
        vi.stubGlobal(
          "Intl",
          Object.create(Intl, { DurationFormat: { value: undefined } }),
        );
      }
    });

    it.each([
      [null, null, null],
      [undefined, null, null],
      [0, "0 sec", "0 sec"],
      [999, "0 sec", "0 sec"],
      [1_000, "1 sec", "1 sec"],
      [1_999, "1 sec", "1 sec"],
      [60_000, "1 min", "1 min"],
      [3_600_000, "1 hr", "1 hr"],
      [3_661_999, "1 hr, 1 min, 1 sec", "1 hr 1 min 1 sec"],
      [3_601_000, "1 hr, 1 sec", "1 hr 1 sec"],
      [90_000_000, "25 hr", "25 hr"],
    ])(
      "preserves duration units and flooring for %j ms",
      async (ms, nativeText, fallbackText) => {
        const { formatDuration } = await import("./format-utils");

        expect(formatDuration(ms)).toBe(native ? nativeText : fallbackText);
      },
    );

    it.each([
      [-1, "-1 sec"],
      [-1_000, "-1 sec"],
      [-60_000, "-0 sec"],
      [NaN, "NaN sec"],
      [Infinity, "\u221e hr"],
      [-Infinity, "NaN sec"],
    ])("preserves legacy output for %s ms", async (ms, expected) => {
      const { formatDuration } = await import("./format-utils");

      expect(formatDuration(ms)).toBe(expected);
    });
  });

  it.each([
    [0, "0 Sek."],
    [3_661_000, "1 Std., 1 Min. und 1 Sek."],
    [3_601_000, "1 Std., 1 Sek."],
  ])("localizes duration joining in German for %i ms", async (ms, expected) => {
    vi.spyOn(Intl, "DurationFormat").mockImplementation(
      function (_locales, options) {
        return new NativeDurationFormat("de-DE", options);
      },
    );
    const { formatDuration } = await import("./format-utils");

    expect(formatDuration(ms)).toBe(expected);
  });
});
