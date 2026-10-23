// Copyright 2026 hyAway contributors
// SPDX-License-Identifier: Apache-2.0

import { describe, expect, it } from "vitest";
import { createPageSlug } from "./format-utils";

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
