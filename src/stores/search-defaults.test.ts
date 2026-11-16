// Copyright 2026 hyAway contributors
// SPDX-License-Identifier: Apache-2.0

import { describe, expect, it } from "vitest";
import {
  formatNamespaceSortValue,
  parseNamespaceSortValue,
  serializeSearchQueryForComparison,
} from "./search-defaults";
import type { RuleGroupType } from "react-querybuilder";

describe("search defaults helpers", () => {
  it("parses Hydrus-style dash separated namespaces", () => {
    expect(
      parseNamespaceSortValue("series-creator-title-volume-chapter-page"),
    ).toEqual(["series", "creator", "title", "volume", "chapter", "page"]);
  });

  it("optionally ignores rule and object-key order while preserving normal ordered comparisons", () => {
    const left: RuleGroupType = {
      id: "left-root",
      combinator: "and",
      rules: [
        { id: "left-tag", field: "tag", operator: "=", value: "creator:alice" },
        {
          id: "left-group",
          combinator: "or",
          rules: [
            { field: "tag", operator: "=", value: "landscape" },
            { field: "tag", operator: "=", value: "portrait" },
          ],
        },
      ],
    };
    const right: RuleGroupType = {
      rules: [
        {
          rules: [
            { value: "portrait", operator: "=", field: "tag" },
            { value: "landscape", operator: "=", field: "tag" },
          ],
          combinator: "or",
          id: "right-group",
        },
        {
          value: "creator:alice",
          operator: "=",
          field: "tag",
          id: "right-tag",
        },
      ],
      combinator: "and",
      id: "right-root",
    };
    const before = structuredClone([left, right]);
    expect(serializeSearchQueryForComparison(left)).not.toBe(
      serializeSearchQueryForComparison(right),
    );
    expect(
      serializeSearchQueryForComparison(left, { ignoreRuleOrder: true }),
    ).toBe(serializeSearchQueryForComparison(right, { ignoreRuleOrder: true }));
    expect([left, right]).toEqual(before);
  });

  it.each([false, true])(
    "ignores IDs and object-key order with ignoreRuleOrder=%s",
    (ignoreRuleOrder) => {
      const left: RuleGroupType = {
        id: "left",
        combinator: "and",
        rules: [
          {
            id: "left-tag",
            field: "tag",
            operator: "=",
            value: "creator:alice",
          },
        ],
      };
      const right: RuleGroupType = {
        rules: [
          {
            value: "creator:alice",
            operator: "=",
            field: "tag",
            id: "right-tag",
          },
        ],
        combinator: "and",
        id: "right",
      };
      expect(serializeSearchQueryForComparison(left, { ignoreRuleOrder })).toBe(
        serializeSearchQueryForComparison(right, { ignoreRuleOrder }),
      );
    },
  );

  it("treats escaped dashes as part of the namespace", () => {
    expect(parseNamespaceSortValue("creator\\-id-series-page")).toEqual([
      "creator-id",
      "series",
      "page",
    ]);
  });

  it("formats namespaces with escaped dashes", () => {
    expect(formatNamespaceSortValue(["creator-id", "series", "page"])).toBe(
      "creator\\-id-series-page",
    );
  });

  it("drops empty and invalid namespace values", () => {
    expect(parseNamespaceSortValue(" Series --bad:value- -Page ")).toEqual([
      "series",
      "page",
    ]);
  });

  it("strips Hydrus-style undesired characters without regex control ranges", () => {
    expect(parseNamespaceSortValue("ser\u0000ies-\u200bcreator")).toEqual([
      "series",
      "creator",
    ]);
  });
});
