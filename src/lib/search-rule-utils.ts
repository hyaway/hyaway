// Copyright 2026 hyAway contributors
// SPDX-License-Identifier: Apache-2.0

import type { RuleGroupType, RuleType } from "react-querybuilder";

export const SEARCH_VIEWING_CONTEXTS = [
  "media",
  "preview",
  "client api",
] as const;
export type SearchViewingContext = (typeof SEARCH_VIEWING_CONTEXTS)[number];

const LEGACY_VIEWING_FIELDS: Partial<
  Record<
    string,
    {
      field: "views" | "viewtime";
      viewingContexts: Array<SearchViewingContext>;
    }
  >
> = {
  media_views: { field: "views", viewingContexts: ["media"] },
  preview_views: { field: "views", viewingContexts: ["preview"] },
  all_views: { field: "views", viewingContexts: [...SEARCH_VIEWING_CONTEXTS] },
  media_viewtime: { field: "viewtime", viewingContexts: ["media"] },
  preview_viewtime: { field: "viewtime", viewingContexts: ["preview"] },
  all_viewtime: {
    field: "viewtime",
    viewingContexts: [...SEARCH_VIEWING_CONTEXTS],
  },
};

export function normalizeSearchViewingStatsRule(rule: RuleType): RuleType {
  const legacy = LEGACY_VIEWING_FIELDS[rule.field];
  return legacy ? { ...rule, ...legacy } : rule;
}

export function normalizeSearchViewingStatsQuery(
  query: RuleGroupType,
): RuleGroupType {
  const rules = query.rules.map((rule) =>
    "rules" in rule
      ? normalizeSearchViewingStatsQuery(rule)
      : normalizeSearchViewingStatsRule(rule),
  );
  return rules.every((rule, index) => rule === query.rules[index])
    ? query
    : { ...query, rules };
}

export function getSearchViewingContexts(
  rule: RuleType & { viewingContexts?: unknown },
): Array<SearchViewingContext> {
  const normalized = normalizeSearchViewingStatsRule(rule);
  const contexts: unknown =
    "viewingContexts" in normalized ? normalized.viewingContexts : undefined;
  if (contexts === undefined) {
    return [...SEARCH_VIEWING_CONTEXTS];
  }
  if (
    !Array.isArray(contexts) ||
    contexts.length === 0 ||
    contexts.some(
      (context: unknown) =>
        context !== "media" &&
        context !== "preview" &&
        context !== "client api",
    )
  ) {
    throw new Error(
      "Search viewing contexts must include media, preview, or client api.",
    );
  }

  return SEARCH_VIEWING_CONTEXTS.filter((context) =>
    contexts.includes(context),
  );
}

export function getSearchViewingStatsPrefix(
  rule: RuleType & { viewingContexts?: unknown },
): string | null {
  const normalized = normalizeSearchViewingStatsRule(rule);
  if (normalized.field !== "views" && normalized.field !== "viewtime") {
    return null;
  }

  return `system:${normalized.field} in ${getSearchViewingContexts(normalized).join(", ")}`;
}

export function isIgnorableTagRuleValue(value: unknown): boolean {
  if (typeof value !== "string") return false;

  const tag = value.trim();
  return tag === "" || tag === "system:" || tag === "system:*";
}
