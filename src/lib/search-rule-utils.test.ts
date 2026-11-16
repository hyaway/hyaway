// Copyright 2026 hyAway contributors
// SPDX-License-Identifier: Apache-2.0

import { describe, expect, it } from "vitest";
import {
  getSearchViewingContexts,
  getSearchViewingStatsPrefix,
  normalizeSearchViewingStatsQuery,
  normalizeSearchViewingStatsRule,
} from "./search-rule-utils";
import type { RuleGroupType } from "react-querybuilder";

describe("viewing statistics search rules", () => {
  it.each([
    ["media_views", "views", ["media"]],
    ["preview_views", "views", ["preview"]],
    ["all_views", "views", ["media", "preview", "client api"]],
    ["media_viewtime", "viewtime", ["media"]],
    ["preview_viewtime", "viewtime", ["preview"]],
    ["all_viewtime", "viewtime", ["media", "preview", "client api"]],
  ])("maps saved %s rules to contexts", (legacy, field, viewingContexts) => {
    expect(
      normalizeSearchViewingStatsRule({
        id: "saved-rule",
        field: legacy,
        operator: ">",
        value: "10",
      }),
    ).toEqual({
      id: "saved-rule",
      field,
      operator: ">",
      value: "10",
      viewingContexts,
    });
  });

  it("normalizes saved rules inside OR groups without changing other rules", () => {
    const tag = { id: "tag", field: "tag", operator: "=", value: "bird" };
    const query: RuleGroupType = {
      id: "root",
      combinator: "and",
      rules: [
        tag,
        {
          id: "or",
          combinator: "or",
          rules: [
            {
              id: "views",
              field: "preview_views",
              operator: ">",
              value: 5,
            },
          ],
        },
      ],
    };

    const normalized = normalizeSearchViewingStatsQuery(query);
    expect(normalized).toMatchObject({
      id: "root",
      rules: [
        tag,
        {
          id: "or",
          rules: [
            {
              id: "views",
              field: "views",
              operator: ">",
              value: 5,
              viewingContexts: ["preview"],
            },
          ],
        },
      ],
    });
    expect(normalized.rules[0]).toBe(tag);
    expect(normalizeSearchViewingStatsQuery(normalized)).toBe(normalized);
    expect(query.rules[1]).toMatchObject({
      rules: [{ field: "preview_views" }],
    });
  });

  it("canonicalizes context selection order and duplicates", () => {
    expect(
      getSearchViewingContexts({
        field: "views",
        operator: ">",
        value: 10,
        viewingContexts: ["client api", "media", "media"],
      }),
    ).toEqual(["media", "client api"]);
  });

  it.each(["", "unknown", null, [], ["media", "unknown"]])(
    "rejects invalid viewing contexts: %j",
    (viewingContexts) => {
      expect(() =>
        getSearchViewingStatsPrefix({
          field: "views",
          operator: ">",
          value: 10,
          viewingContexts,
        }),
      ).toThrow(
        "Search viewing contexts must include media, preview, or client api.",
      );
    },
  );
});
