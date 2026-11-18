// Copyright 2026 hyAway contributors
// SPDX-License-Identifier: Apache-2.0

import { assert, describe, expect, it } from "vitest";
import { queryToHydrusSearch, ruleToSearchTag } from "./query-to-hydrus-search";
import {
  buildRatingFieldGroups,
  buildSystemFieldOptions,
  buildSystemFieldSelectorGroups,
  buildSystemTags,
  getSelectedSystemTagForRule,
  isNoValueField,
  systemTagToRule,
} from "./query-builder-fields";
import {
  getRootSearchEntries,
  handleAddRule,
} from "./system-predicate-builder-helpers";
import type { RuleGroupType, RuleType } from "react-querybuilder";
import type { RatingServiceInfo } from "@/integrations/hydrus-api/models";
import { ServiceType } from "@/integrations/hydrus-api/models";

const makeRule = (
  field: string,
  operator: string,
  value: unknown,
): RuleType => ({ field, operator, value });

type NamespacedRule = RuleType & { tagNamespace?: string };
type FileRelationshipRule = RuleType & { relationshipType?: string };

const withTagNamespace = (
  rule: RuleType,
  tagNamespace: string | undefined,
): NamespacedRule => ({ ...rule, tagNamespace });

const withFileRelationshipType = (
  rule: RuleType,
  relationshipType: string,
): FileRelationshipRule => ({ ...rule, relationshipType });

function getOptionNames(options: unknown): Array<string> {
  if (!Array.isArray(options)) return [];

  return options.flatMap((option): Array<string> => {
    if (typeof option === "string") return [option];
    if (typeof option !== "object" || option === null) return [];
    if ("name" in option && typeof option.name === "string") {
      return [option.name];
    }
    if ("value" in option && typeof option.value === "string") {
      return [option.value];
    }
    if ("options" in option) return getOptionNames(option.options);
    return [];
  });
}

const makeQuery = (
  combinator: "and" | "or",
  rules: RuleGroupType["rules"],
): RuleGroupType => ({ combinator, rules });

describe("ruleToSearchTag", () => {
  it("round-trips similarity searches as editable hash and distance fields", () => {
    const hash = "a".repeat(64);
    const tag = `system:similar to ${hash} with distance 4`;
    const rule = systemTagToRule(tag);
    expect(rule).toEqual({
      field: "similar_to",
      operator: "=",
      similarHash: hash,
      value: "4",
    });
    assert(rule?.field === "similar_to");
    expect(ruleToSearchTag(rule)).toBe(tag);
    const edited = { ...rule, similarHash: "b".repeat(64), value: "0" };
    expect(ruleToSearchTag(edited)).toBe(
      `system:similar to ${"b".repeat(64)} with distance 0`,
    );
    expect(systemTagToRule(`system:similar to ${hash}`)?.value).toBe("4");
  });

  it("keeps incomplete similarity rules visible without executing them", () => {
    const rule = {
      field: "similar_to",
      operator: "=",
      value: "4",
      similarHash: "",
    };
    expect(ruleToSearchTag(rule)).toBeNull();
    expect(ruleToSearchTag(rule, { allowIncomplete: true })).toBe(
      "system:similar to (hash) with distance 4",
    );
    const incomplete = { ...rule, similarHash: "a".repeat(64), value: "" };
    expect(ruleToSearchTag(incomplete)).toBeNull();
  });

  it.each([
    [
      makeRule("tag", "=", "copyright: public domain"),
      "copyright: public domain",
    ],
    [makeRule("tag", "=", "  creator:somebody  "), "creator:somebody"],
    [makeRule("tag", "=", "series:"), "series:*"],
    [makeRule("tag", "=", "-series:"), "-series:*"],
    [makeRule("tag", "=", ""), null],
    [makeRule("tag", "=", "   "), null],
    [makeRule("tag", "=", "---"), null],
    [makeRule("tag", "=", "system:"), null],
    [makeRule("tag", "=", " system:* "), null],
    [makeRule("tag", "=", 123), null],
  ])("converts tag rule %#", (rule, expected) => {
    expect(ruleToSearchTag(rule)).toBe(expected);
  });

  it.each([
    [makeRule("inbox", "=", ""), "system:inbox"],
    [makeRule("archive", "=", ""), "system:archive"],
    [makeRule("everything", "=", ""), "system:everything"],
  ])("converts status field %#", (rule, expected) => {
    expect(ruleToSearchTag(rule)).toBe(expected);
  });

  it.each([
    ["audio", "system:has audio", "system:no audio"],
    ["transparency", "system:has transparency", "system:no transparency"],
    ["exif", "system:has exif", "system:no exif"],
    ["xmp", "system:has xmp", "system:no xmp"],
    ["iptc", "system:has iptc", "system:no iptc"],
    ["icc_profile", "system:has icc profile", "system:no icc profile"],
    [
      "embedded_metadata",
      "system:has embedded metadata",
      "system:no embedded metadata",
    ],
    [
      "software_source",
      "system:has software/source metadata",
      "system:no software/source metadata",
    ],
    [
      "forced_filetype",
      "system:has forced filetype",
      "system:no forced filetype",
    ],
    ["duration_presence", "system:has duration", "system:no duration"],
    ["framerate_presence", "system:has framerate", "system:no framerate"],
    ["frames_presence", "system:has frames", "system:no frames"],
    ["tags_presence", "system:has tags", "system:untagged"],
    ["urls_presence", "system:has urls", "system:no urls"],
    ["notes_presence", "system:has notes", "system:no notes"],
    ["words_presence", "system:has words", "system:no words"],
  ])("converts has-only field %s", (field, hasLabel, hasNotLabel) => {
    expect(ruleToSearchTag(makeRule(field, "has", ""))).toBe(hasLabel);
    expect(ruleToSearchTag(makeRule(field, "has_not", ""))).toBe(hasNotLabel);
  });

  it.each([
    [makeRule("rating:likes", "has", ""), "system:has rating for likes"],
    [makeRule("rating:likes", "has_not", ""), "system:no rating for likes"],
    [makeRule("rating:likes", "=", "liked"), "system:rating for likes = like"],
    [
      makeRule("rating:likes", "=", "disliked"),
      "system:rating for likes = dislike",
    ],
    [makeRule("rating:score", ">", 3), "system:rating for score > 3"],
    [makeRule("rating:score", ">=", 3), "system:rating for score >= 3"],
    [makeRule("rating:score", "<=", 3), "system:rating for score <= 3"],
    [makeRule("rating:score", "=", 0), "system:rating for score = 0"],
    [makeRule("rating:score", "=", ""), null],
    [makeRule("rating:score", "=", null), null],
  ])("converts rating rule %#", (rule, expected) => {
    expect(ruleToSearchTag(rule)).toBe(expected);
  });

  it.each([
    ["width", ">", 640, "system:width > 640"],
    ["width", ">=", 640, "system:width >= 640"],
    ["height", "<", 480, "system:height < 480"],
    ["height", "<=", 480, "system:height <= 480"],
    ["ratio", "=", "16:9", "system:ratio = 16:9"],
    ["num_pixels", ">", "1mp", "system:num pixels > 1mp"],
    ["filesize", "<", "10mb", "system:filesize < 10mb"],
    ["limit", "=", 50, "system:limit = 50"],
    ["filetype", "=", "image/jpeg", "system:filetype = image/jpeg"],
    ["num_tags", ">", 12, "system:number of tags > 12"],
    ["num_words", ">", 100, "system:number of words > 100"],
    ["num_words", "=", 0, "system:number of words = 0"],
    ["duration_value", ">", "5s", "system:duration > 5s"],
    ["framerate", ">", 24, "system:framerate > 24"],
    [
      "file_service",
      "is currently in",
      "my files",
      "system:file service is currently in my files",
    ],
    [
      "file_service",
      "is not currently in",
      "trash",
      "system:file service is not currently in trash",
    ],
    ["num_urls", ">", 0, "system:number of urls > 0"],
    ["num_notes", ">", 0, "system:number of notes > 0"],
    ["num_frames", ">", 1, "system:number of frames > 1"],
    ["import_time", "<", "7 days ago", "system:import time < 7 days ago"],
    ["modified_time", ">", "2024-01-01", "system:modified time > 2024-01-01"],
    ["archived_time", "<", "30 days ago", "system:archived time < 30 days ago"],
    [
      "last_viewed_time",
      ">",
      "1 day ago",
      "system:last viewed time > 1 day ago",
    ],
    ["hash", "=", "abc123", "system:hash = abc123"],
    ["media_views", ">", 10, "system:views in media > 10"],
    ["preview_views", ">", 5, "system:views in preview > 5"],
    ["all_views", ">", 15, "system:views in media, preview, client api > 15"],
    ["all_views", "=", 0, "system:views in media, preview, client api = 0"],
    ["media_viewtime", ">", "1 hour", "system:viewtime in media > 1 hour"],
    [
      "preview_viewtime",
      ">",
      "10 minutes",
      "system:viewtime in preview > 10 minutes",
    ],
    [
      "all_viewtime",
      ">",
      "2 hours",
      "system:viewtime in media, preview, client api > 2 hours",
    ],
  ])(
    "converts comparison/value field %s",
    (field, operator, value, expected) => {
      expect(ruleToSearchTag(makeRule(field, operator, value))).toBe(expected);
    },
  );

  it.each([
    ["views", "10"],
    ["viewtime", "10 minutes"],
  ])("converts %s with selected viewing contexts", (field, value) => {
    for (const contexts of [
      ["media", "preview", "client api"],
      ["media"],
      ["preview"],
      ["client api"],
      ["media", "client api"],
    ]) {
      const rule = {
        ...makeRule(field, ">", value),
        viewingContexts: contexts,
      };
      expect(ruleToSearchTag(rule)).toBe(
        `system:${field} in ${contexts.join(", ")} > ${value}`,
      );
      expect(
        ruleToSearchTag({ ...rule, value: "" }, { allowIncomplete: true }),
      ).toBe(`system:${field} in ${contexts.join(", ")} > (empty)`);
    }
  });

  it.each([
    ["all_views", "system:views in media, preview, client api"],
    ["all_viewtime", "system:viewtime in media, preview, client api"],
  ])(
    "includes all viewing contexts in incomplete %s previews",
    (field, tag) => {
      expect(
        ruleToSearchTag(makeRule(field, ">", ""), { allowIncomplete: true }),
      ).toBe(`${tag} > (empty)`);
    },
  );

  it.each([
    ["views", "system:views"],
    ["viewtime", "system:viewtime"],
  ])(
    "resolves the %s suggestion with all contexts by default",
    (field, tag) => {
      expect(buildSystemTags()).toContain(tag);
      const rule = systemTagToRule(tag);
      assert(rule);
      expect(rule).toMatchObject({ field });
      expect(
        ruleToSearchTag(makeRule(rule.field, rule.operator, rule.value)),
      ).toBe(`${tag} in media, preview, client api > ${rule.value}`);
    },
  );

  it.each([
    [
      makeRule("url_exact", "has", "https://example.test/post/1"),
      "system:has url https://example.test/post/1",
    ],
    [
      makeRule("url_exact", "has_not", "https://example.test/post/1"),
      "system:does not have url https://example.test/post/1",
    ],
    [
      makeRule("url_regex", "has", "example\\.test"),
      "system:has url matching regex example\\.test",
    ],
    [
      makeRule("url_regex", "has_not", "example\\.test"),
      "system:does not have url matching regex example\\.test",
    ],
    [
      makeRule("url_domain", "has", "example.test"),
      "system:has url with domain example.test",
    ],
    [
      makeRule("url_domain", "has_not", "example.test"),
      "system:does not have url with domain example.test",
    ],
    [
      makeRule("note_name", "has", "translation"),
      'system:has note with name "translation"',
    ],
    [
      makeRule("note_name", "has_not", "translation"),
      'system:does not have note with name "translation"',
    ],
  ])("converts URL and note field %#", (rule, expected) => {
    expect(ruleToSearchTag(rule)).toBe(expected);
  });

  it.each([
    makeRule("unknown", "=", "value"),
    makeRule("width", "=", ""),
    makeRule("width", "=", null),
    makeRule("width", "=", undefined),
  ])("returns null for unsupported or empty value rule %#", (rule) => {
    expect(ruleToSearchTag(rule)).toBeNull();
  });
});

describe("word count and metadata predicates", () => {
  it.each([
    ["xmp", "system:has xmp", "system:no xmp"],
    ["iptc", "system:has iptc", "system:no iptc"],
    [
      "software_source",
      "system:has software/source metadata",
      "system:no software/source metadata",
    ],
    ["words_presence", "system:has words", "system:no words"],
  ])("exposes both %s choices without a value input", (field, has, hasNot) => {
    const options = buildSystemFieldOptions().flatMap((group) => group.options);
    for (const [tag, operator] of [
      [has, "has"],
      [hasNot, "has_not"],
    ]) {
      expect(buildSystemTags()).toContain(tag);
      expect(options).toContainEqual({ name: tag, label: tag });
      const rule = systemTagToRule(tag);
      assert(rule);
      expect(rule).toMatchObject({ field, operator });
      expect(isNoValueField(rule.field, rule.operator)).toBe(true);
      expect(ruleToSearchTag(makeRule(rule.field, rule.operator, ""))).toBe(
        tag,
      );
      expect(getSelectedSystemTagForRule(field, operator)).toBe(tag);
    }
  });

  it("resolves word count to an editable numeric filter", () => {
    const rule = systemTagToRule("system:number of words");
    assert(rule);
    expect(rule).toMatchObject({ field: "num_words", operator: ">" });
    expect(isNoValueField(rule.field, rule.operator)).toBe(false);
    for (const operator of ["=", "≠", ">", ">=", "<", "<=", "≈"]) {
      expect(ruleToSearchTag(makeRule(rule.field, operator, 25))).toBe(
        `system:number of words ${operator} 25`,
      );
    }
    expect(ruleToSearchTag(makeRule(rule.field, ">", ""))).toBeNull();
    expect(
      ruleToSearchTag(makeRule(rule.field, ">", ""), { allowIncomplete: true }),
    ).toBe("system:number of words > (empty)");
  });
});

describe("namespace tag counts", () => {
  it("keeps namespace color out of staged search entry data", () => {
    const entries = getRootSearchEntries(
      makeQuery("and", [
        {
          ...withTagNamespace(
            makeRule("num_namespace_tags", ">", 2),
            " character ",
          ),
          id: "namespace-count",
        },
      ]),
    );
    expect(entries[0]).toMatchObject({
      entry: "system:number of character tags > 2",
    });
    expect("colorNamespace" in entries[0]).toBe(false);
  });

  it.each(["=", "≠", ">", "<", "≈"])(
    "converts namespace counts with %s",
    (operator) => {
      const rule = {
        ...makeRule("num_namespace_tags", operator, 0),
        tagNamespace: " character ",
      };
      expect(ruleToSearchTag(rule)).toBe(
        `system:number of character tags ${operator} 0`,
      );
    },
  );

  it("supports unnamespaced tags and namespaces containing spaces", () => {
    for (const tagNamespace of ["unnamespaced", "original creator"]) {
      const rule = {
        ...makeRule("num_namespace_tags", ">", 2),
        tagNamespace,
      };
      expect(queryToHydrusSearch(makeQuery("and", [rule]))).toEqual([
        `system:number of ${tagNamespace} tags > 2`,
      ]);
    }
  });

  it("keeps incomplete namespace counts out of executable searches", () => {
    const rule = makeRule("num_namespace_tags", ">", 2);
    for (const tagNamespace of [undefined, "", "   "]) {
      const incomplete = { ...rule, tagNamespace };
      expect(ruleToSearchTag(incomplete)).toBeNull();
      expect(ruleToSearchTag(incomplete, { allowIncomplete: true })).toBe(
        "system:number of (namespace) tags > 2",
      );
    }
    const missingCount = { ...rule, tagNamespace: "character", value: "" };
    expect(ruleToSearchTag(missingCount)).toBeNull();
    expect(ruleToSearchTag(missingCount, { allowIncomplete: true })).toBe(
      "system:number of character tags > (empty)",
    );
  });

  it("resolves the namespace count suggestion to a numeric rule", () => {
    const tag = "system:number of tags in namespace";
    expect(buildSystemTags()).toContain(tag);
    const rule = systemTagToRule(tag);
    assert(rule);
    expect(rule).toMatchObject({
      field: "num_namespace_tags",
      operator: ">",
      value: "2",
      tagNamespace: "unnamespaced",
    });
    expect(isNoValueField(rule.field, rule.operator)).toBe(false);
    expect(
      buildSystemFieldOptions().find((group) => group.label === "system:tags")
        ?.options,
    ).toContainEqual({ name: tag, label: tag });
  });
});

describe("numeric tag filters", () => {
  it("defaults numeric tags to any namespace", () => {
    const rule = systemTagToRule("system:tag as number");
    assert(rule);
    expect(rule).toMatchObject({ tagNamespace: "any namespace" });
  });

  it.each([
    [">", 10],
    ["<", 0],
    ["≈", -4],
  ])("converts %s comparisons to integer numeric tags", (operator, value) => {
    const rule = {
      ...makeRule("tag_as_number", operator, value),
      tagNamespace: " page ",
    };
    expect(ruleToSearchTag(rule)).toBe(
      `system:tag as number page ${operator} ${value}`,
    );
  });

  it.each(["unnamespaced", "any namespace", "original creator"])(
    "supports the %s namespace",
    (tagNamespace) => {
      const rule = {
        ...makeRule("tag_as_number", ">", 2),
        tagNamespace,
      };
      expect(ruleToSearchTag(rule)).toBe(
        `system:tag as number ${tagNamespace} > 2`,
      );
    },
  );

  it("omits incomplete rules while preserving their staged previews", () => {
    const rule = makeRule("tag_as_number", ">", 10);
    for (const tagNamespace of [undefined, "", "   "]) {
      const incomplete = { ...rule, tagNamespace };
      expect(ruleToSearchTag(incomplete)).toBeNull();
      expect(ruleToSearchTag(incomplete, { allowIncomplete: true })).toBe(
        "system:tag as number (namespace) > 10",
      );
    }

    const missingValue: NamespacedRule = {
      ...rule,
      id: "numeric-tag",
      tagNamespace: "page",
      value: "",
    };
    expect(ruleToSearchTag(missingValue)).toBeNull();
    expect(ruleToSearchTag(missingValue, { allowIncomplete: true })).toBe(
      "system:tag as number page > (empty)",
    );
    expect(
      getRootSearchEntries(makeQuery("and", [missingValue]))[0],
    ).toMatchObject({
      entry: "system:tag as number page > (empty)",
    });
  });

  it("keeps complete and incomplete numeric tags in OR groups consistent", () => {
    expect(
      queryToHydrusSearch(
        makeQuery("and", [
          makeQuery("or", [
            withTagNamespace(makeRule("tag_as_number", ">", 10), "page"),
            makeRule("tag_as_number", "<", 3),
          ]),
        ]),
      ),
    ).toEqual(["system:tag as number page > 10"]);
  });

  it("resolves the suggestion to the restricted numeric field", () => {
    const tag = "system:tag as number";
    expect(buildSystemTags()).toContain(tag);
    const rule = systemTagToRule(tag);
    assert(rule);
    expect(rule).toMatchObject({
      field: "tag_as_number",
      operator: ">",
      value: "0",
    });
    const field = buildSystemFieldSelectorGroups()
      .flatMap((group) => group.options)
      .find(
        (option) =>
          typeof option !== "string" &&
          "name" in option &&
          option.name === "tag_as_number",
      );
    expect(getOptionNames(field?.operators)).toEqual([">", "<", "≈"]);
  });
});

describe("file relationship filters", () => {
  it("defaults new relationship counts to potential duplicates above two", () => {
    const rule = handleAddRule(
      makeRule("tag", "=", ""),
      [],
      makeQuery("and", []),
      { addSystem: true, systemField: "num_file_relationships" },
    );
    expect(rule).toMatchObject({
      field: "num_file_relationships",
      operator: ">",
      value: "2",
      relationshipType: "potential duplicates",
    });
  });

  it.each([
    ["is", "system:is the best quality file of its duplicate group"],
    ["is_not", "system:is not the best quality file of its duplicate group"],
  ])("converts %s duplicate-group quality", (operator, tag) => {
    expect(
      ruleToSearchTag(makeRule("file_relationship_quality", operator, "")),
    ).toBe(tag);
    expect(isNoValueField("file_relationship_quality", operator)).toBe(true);
    const suggestion = systemTagToRule(tag);
    assert(suggestion);
    expect(suggestion).toMatchObject({
      field: "file_relationship_quality",
      operator,
    });
  });

  it.each([
    ["duplicates", "duplicates"],
    ["alternates", "alternates"],
    ["potential duplicates", "potential duplicates"],
    ["not related/false positive", "not related/false positive"],
  ] as const)("converts %s relationship counts", (relationshipType, unit) => {
    const rule = {
      ...makeRule("num_file_relationships", ">", 2),
      relationshipType,
    };
    expect(ruleToSearchTag(rule)).toBe(
      `system:number of file relationships > 2 ${unit}`,
    );
  });

  it.each(["=", ">", "<", "≈"])(
    "supports the %s relationship-count operator",
    (operator) => {
      const rule = {
        ...makeRule("num_file_relationships", operator, 0),
        relationshipType: "duplicates",
      };
      expect(ruleToSearchTag(rule)).toBe(
        `system:number of file relationships ${operator} 0 duplicates`,
      );
    },
  );

  it("omits incomplete relationship counts while preserving previews", () => {
    const missingType = makeRule("num_file_relationships", ">", 2);
    expect(ruleToSearchTag(missingType)).toBeNull();
    expect(ruleToSearchTag(missingType, { allowIncomplete: true })).toBe(
      "system:number of file relationships > 2 (relationship)",
    );

    const missingValue = {
      ...makeRule("num_file_relationships", ">", ""),
      relationshipType: "alternates",
    };
    expect(ruleToSearchTag(missingValue)).toBeNull();
    expect(ruleToSearchTag(missingValue, { allowIncomplete: true })).toBe(
      "system:number of file relationships > (empty) alternates",
    );
  });

  it("converts complete relationship counts in OR groups", () => {
    expect(
      queryToHydrusSearch(
        makeQuery("and", [
          makeQuery("or", [
            withFileRelationshipType(
              makeRule("num_file_relationships", ">", 2),
              "duplicates",
            ),
            makeRule("num_file_relationships", "<", 3),
          ]),
        ]),
      ),
    ).toEqual(["system:number of file relationships > 2 duplicates"]);
  });

  it("exposes relationship fields and quality suggestions", () => {
    const relationshipGroup = buildSystemFieldOptions().find(
      (group) => group.label === "system:file relationships",
    );
    expect(relationshipGroup?.options).toEqual(
      expect.arrayContaining([
        {
          name: "system:is the best quality file of its duplicate group",
          label: "system:is the best quality file of its duplicate group",
        },
        {
          name: "system:is not the best quality file of its duplicate group",
          label: "system:is not the best quality file of its duplicate group",
        },
        {
          name: "system:number of file relationships",
          label: "system:number of file relationships",
        },
      ]),
    );
    const rule = systemTagToRule("system:number of file relationships");
    assert(rule);
    expect(rule).toMatchObject({
      field: "num_file_relationships",
      operator: ">",
      value: "2",
      relationshipType: "potential duplicates",
    });
  });
});

describe("queryToHydrusSearch", () => {
  it("returns an empty search for empty or fully ignored queries", () => {
    expect(queryToHydrusSearch(makeQuery("and", []))).toEqual([]);
    expect(
      queryToHydrusSearch(
        makeQuery("and", [
          makeRule("tag", "=", ""),
          makeRule("tag", "=", "system:"),
          makeRule("width", "=", null),
          makeQuery("or", [makeRule("tag", "=", "system:*")]),
        ]),
      ),
    ).toEqual([]);
  });

  it("converts top-level AND rules to separate Hydrus search entries", () => {
    expect(
      queryToHydrusSearch(
        makeQuery("and", [
          makeRule("tag", "=", "copyright: public domain"),
          makeRule("inbox", "=", ""),
          makeRule("width", ">", 640),
        ]),
      ),
    ).toEqual([
      "copyright: public domain",
      "system:inbox",
      "system:width > 640",
    ]);
  });

  it("converts nested OR groups to Hydrus OR arrays", () => {
    expect(
      queryToHydrusSearch(
        makeQuery("and", [
          makeRule("tag", "=", "creator:one"),
          makeQuery("or", [
            makeRule("tag", "=", "series:alpha"),
            makeRule("tag", "=", "series:beta"),
          ]),
          makeRule("height", "<", 480),
        ]),
      ),
    ).toEqual([
      "creator:one",
      ["series:alpha", "series:beta"],
      "system:height < 480",
    ]);
  });

  it("collapses single-entry nested OR groups to a plain search entry", () => {
    expect(
      queryToHydrusSearch(
        makeQuery("and", [
          makeRule("tag", "=", "creator:one"),
          makeQuery("or", [
            makeRule("tag", "=", ""),
            makeRule("tag", "=", "series:alpha"),
          ]),
        ]),
      ),
    ).toEqual(["creator:one", "series:alpha"]);
  });

  it("omits nested OR groups when all collected rules are ignored", () => {
    expect(
      queryToHydrusSearch(
        makeQuery("and", [
          makeRule("tag", "=", "creator:one"),
          makeQuery("or", [
            makeRule("tag", "=", ""),
            makeRule("tag", "=", "system:*"),
            makeRule("unknown", "=", "value"),
          ]),
          makeRule("archive", "=", ""),
        ]),
      ),
    ).toEqual(["creator:one", "system:archive"]);
  });

  it("fails when the root group is not AND", () => {
    expect(() =>
      queryToHydrusSearch(
        makeQuery("or", [
          makeRule("tag", "=", "series:alpha"),
          makeRule("archive", "=", ""),
        ]),
      ),
    ).toThrow("Search query root group must use AND combinator.");
  });

  it("fails when nested groups are not OR", () => {
    expect(() =>
      queryToHydrusSearch(
        makeQuery("and", [
          makeRule("tag", "=", "creator:one"),
          makeQuery("and", [
            makeRule("tag", "=", "series:alpha"),
            makeRule("width", ">", 640),
          ]),
        ]),
      ),
    ).toThrow("Search query nested groups must use OR combinator.");
  });

  it("fails when OR groups contain nested groups", () => {
    expect(() =>
      queryToHydrusSearch(
        makeQuery("and", [
          makeQuery("or", [
            makeRule("tag", "=", "series:alpha"),
            makeQuery("and", [
              makeRule("tag", "=", "creator:one"),
              makeRule("width", ">", 640),
            ]),
          ]),
        ]),
      ),
    ).toThrow("Search query OR groups cannot contain nested groups.");
  });

  it("ignores bare system namespace tag rules", () => {
    const query: RuleGroupType = {
      combinator: "and",
      rules: [
        { field: "tag", operator: "=", value: "system:" },
        { field: "tag", operator: "=", value: " system:* " },
        { field: "tag", operator: "=", value: "series:" },
      ],
    };

    expect(queryToHydrusSearch(query)).toEqual(["series:*"]);
  });
});

describe("rating system predicate metadata", () => {
  const ratingService: RatingServiceInfo = {
    name: "score",
    type: ServiceType.RATING_NUMERICAL,
    type_pretty: "numerical rating",
    min_stars: 1,
    max_stars: 5,
    star_shape: "fat star",
  };

  const ratingFieldGroups = buildRatingFieldGroups([
    ["rating-service-key", ratingService],
  ]);

  it("adds rating service predicates to system tag suggestions", () => {
    expect(buildSystemTags(ratingFieldGroups)).toEqual(
      expect.arrayContaining([
        "system:rating for score",
        "system:has rating for score",
        "system:no rating for score",
      ]),
    );
  });

  it("groups rating services as second-level system field options", () => {
    expect(buildSystemFieldOptions(ratingFieldGroups)).toEqual([
      {
        label: "system:rating",
        inline: undefined,
        options: [{ name: "system:rating for score", label: "score" }],
      },
    ]);
  });

  it("keeps rating services as one field selector option per service", () => {
    expect(buildSystemFieldSelectorGroups(ratingFieldGroups)).toMatchObject([
      {
        label: "system:rating",
        options: [{ name: "system:rating for score", label: "score" }],
      },
    ]);
  });

  it("resolves the displayed system tag for selected rating rules", () => {
    expect(
      getSelectedSystemTagForRule("rating:score", "=", ratingFieldGroups),
    ).toBe("system:rating for score");
  });

  it("converts rating service system tags back to query builder rules", () => {
    expect(
      systemTagToRule("system:rating for score", ratingFieldGroups),
    ).toEqual({
      field: "rating:score",
      operator: "=",
      value: "5",
    });
    expect(
      systemTagToRule("system:has rating for score", ratingFieldGroups),
    ).toEqual({ field: "rating:score", operator: "has", value: "" });
    expect(
      systemTagToRule("system:no rating for score", ratingFieldGroups),
    ).toEqual({ field: "rating:score", operator: "has_not", value: "" });
  });
});
