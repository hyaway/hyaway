// Copyright 2026 hyAway contributors
// SPDX-License-Identifier: Apache-2.0

import {
  getHasRatingSystemTag,
  getNoRatingSystemTag,
  getRatingSystemTag,
  isRatingFieldName,
} from "./rating-predicate-utils";
import type { RuleGroupType, RuleType } from "react-querybuilder";
import type { HydrusTagSearch } from "@/integrations/hydrus-api/models";
import type { FileRelationshipType } from "@/stores/search-defaults";
import {
  getSearchViewingStatsPrefix,
  isIgnorableTagRuleValue,
} from "@/lib/search-rule-utils";

/** Names of fields that are pure has/does-not-have toggles (no value input ever). */
export const HAS_ONLY_FIELDS = new Set([
  "audio",
  "transparency",
  "exif",
  "xmp",
  "iptc",
  "icc_profile",
  "embedded_metadata",
  "software_source",
  "forced_filetype",
  "words_presence",
  "duration_presence",
  "framerate_presence",
  "frames_presence",
  "tags_presence",
  "urls_presence",
  "notes_presence",
  "file_relationship_quality",
]);

/** A positive/negative system-predicate pair for a no-value operator. */
type NoValueLabels =
  | [
      positive: `system:has ${string}`,
      negative: `system:no ${string}` | `system:untagged`,
    ]
  | [positive: `system:is ${string}`, negative: `system:is not ${string}`];

function invariant(condition: boolean, message: string): asserts condition {
  if (!condition) throw new Error(message);
}

type RuleToSearchTagOptions = {
  allowIncomplete?: boolean;
};

const hasRuleValue = (value: unknown) => Boolean(value || value === 0);
const EMPTY_VALUE_LABEL = "(empty)";
function getRuleTagNamespace(rule: RuleType): string {
  return "tagNamespace" in rule && typeof rule.tagNamespace === "string"
    ? rule.tagNamespace.trim()
    : "";
}

function getRuleSimilarHash(rule: RuleType): string {
  return "similarHash" in rule && typeof rule.similarHash === "string"
    ? rule.similarHash.trim()
    : "";
}

function getRuleFileRelationshipType(
  rule: RuleType,
): FileRelationshipType | null {
  if (!("relationshipType" in rule)) return null;
  switch (rule.relationshipType) {
    case "duplicates":
    case "alternates":
    case "potential duplicates":
    case "not related/false positive":
      return rule.relationshipType;
    default:
      return null;
  }
}

function incompleteRuleToSearchTag(rule: RuleType): string {
  const { field, operator } = rule;

  if (field === "tag") return EMPTY_VALUE_LABEL;
  if (isRatingFieldName(field)) {
    return `${getRatingSystemTag(field)} ${operator} ${EMPTY_VALUE_LABEL}`;
  }

  const viewingStatsPrefix = getSearchViewingStatsPrefix(rule);
  if (viewingStatsPrefix) {
    return `${viewingStatsPrefix} ${operator} ${EMPTY_VALUE_LABEL}`;
  }

  switch (field) {
    case "width":
      return `system:width ${operator} ${EMPTY_VALUE_LABEL}`;
    case "height":
      return `system:height ${operator} ${EMPTY_VALUE_LABEL}`;
    case "ratio":
      return `system:ratio ${operator} ${EMPTY_VALUE_LABEL}`;
    case "num_pixels":
      return `system:num pixels ${operator} ${EMPTY_VALUE_LABEL}`;
    case "filesize":
      return `system:filesize ${operator} ${EMPTY_VALUE_LABEL}`;
    case "limit":
      return `system:limit = ${EMPTY_VALUE_LABEL}`;
    case "filetype":
      return `system:filetype ${operator} ${EMPTY_VALUE_LABEL}`;
    case "num_tags":
      return `system:number of tags ${operator} ${EMPTY_VALUE_LABEL}`;
    case "num_namespace_tags":
      return `system:number of ${getRuleTagNamespace(rule) || "(namespace)"} tags ${operator} ${hasRuleValue(rule.value) ? rule.value : EMPTY_VALUE_LABEL}`;
    case "tag_as_number":
      return `system:tag as number ${getRuleTagNamespace(rule) || "(namespace)"} ${operator} ${hasRuleValue(rule.value) ? rule.value : EMPTY_VALUE_LABEL}`;
    case "num_file_relationships":
      return `system:number of file relationships ${operator} ${hasRuleValue(rule.value) ? rule.value : EMPTY_VALUE_LABEL} ${getRuleFileRelationshipType(rule) ?? "(relationship)"}`;
    case "num_words":
      return `system:number of words ${operator} ${EMPTY_VALUE_LABEL}`;
    case "duration_value":
      return `system:duration ${operator} ${EMPTY_VALUE_LABEL}`;
    case "framerate":
      return `system:framerate ${operator} ${EMPTY_VALUE_LABEL}`;
    case "file_service":
      return `system:file service ${normalizeFileServiceOperator(operator)} ${EMPTY_VALUE_LABEL}`;
    case "num_urls":
      return `system:number of urls ${operator} ${EMPTY_VALUE_LABEL}`;
    case "num_notes":
      return `system:number of notes ${operator} ${EMPTY_VALUE_LABEL}`;
    case "num_frames":
      return `system:number of frames ${operator} ${EMPTY_VALUE_LABEL}`;
    case "import_time":
      return `system:import time ${operator} ${EMPTY_VALUE_LABEL}`;
    case "modified_time":
      return `system:modified time ${operator} ${EMPTY_VALUE_LABEL}`;
    case "archived_time":
      return `system:archived time ${operator} ${EMPTY_VALUE_LABEL}`;
    case "last_viewed_time":
      return `system:last viewed time ${operator} ${EMPTY_VALUE_LABEL}`;
    case "hash":
      return `system:hash ${operator} ${EMPTY_VALUE_LABEL}`;
    case "similar_to":
      return `system:similar to ${getRuleSimilarHash(rule) || "(hash)"} with distance ${hasRuleValue(rule.value) ? rule.value : EMPTY_VALUE_LABEL}`;
    case "url_exact":
      return operator === "has"
        ? `system:has url ${EMPTY_VALUE_LABEL}`
        : `system:does not have url ${EMPTY_VALUE_LABEL}`;
    case "url_regex":
      return operator === "has"
        ? `system:has url matching regex ${EMPTY_VALUE_LABEL}`
        : `system:does not have url matching regex ${EMPTY_VALUE_LABEL}`;
    case "url_domain":
      return operator === "has"
        ? `system:has url with domain ${EMPTY_VALUE_LABEL}`
        : `system:does not have url with domain ${EMPTY_VALUE_LABEL}`;
    case "note_name":
      return operator === "has"
        ? `system:has note with name ${EMPTY_VALUE_LABEL}`
        : `system:does not have note with name ${EMPTY_VALUE_LABEL}`;
    default:
      return EMPTY_VALUE_LABEL;
  }
}

export function ruleToSearchTag(
  rule: RuleType,
  options: RuleToSearchTagOptions = {},
): string | null {
  const { field, operator, value } = rule;

  // Tag field — value is the raw tag string (prefix with - to negate)
  if (field === "tag") {
    if (typeof value !== "string" || isIgnorableTagRuleValue(value)) {
      return options.allowIncomplete ? incompleteRuleToSearchTag(rule) : null;
    }
    let tag = value.trim();
    if (tag.replace(/^-+/, "") === "") {
      return options.allowIncomplete ? incompleteRuleToSearchTag(rule) : null;
    }
    // Bare namespace (e.g. "series:" or "-series:") → wildcard
    if (tag.endsWith(":")) tag += "*";
    else if (tag.includes(":") && tag.endsWith(":-")) {
      // handle edge case like "-series:" parsed oddly — shouldn't happen but safe
    }
    return tag;
  }

  // Status fields — standalone, no value needed
  if (field === "inbox") return "system:inbox";
  if (field === "archive") return "system:archive";
  if (field === "everything") return "system:everything";

  // Has / does not have fields (pure toggles — no value input)
  if (HAS_ONLY_FIELDS.has(field)) {
    const fieldLabels: Record<string, NoValueLabels> = {
      audio: ["system:has audio", "system:no audio"],
      transparency: ["system:has transparency", "system:no transparency"],
      exif: ["system:has exif", "system:no exif"],
      xmp: ["system:has xmp", "system:no xmp"],
      iptc: ["system:has iptc", "system:no iptc"],
      icc_profile: ["system:has icc profile", "system:no icc profile"],
      embedded_metadata: [
        "system:has embedded metadata",
        "system:no embedded metadata",
      ],
      software_source: [
        "system:has software/source metadata",
        "system:no software/source metadata",
      ],
      forced_filetype: [
        "system:has forced filetype",
        "system:no forced filetype",
      ],
      words_presence: ["system:has words", "system:no words"],
      duration_presence: ["system:has duration", "system:no duration"],
      framerate_presence: ["system:has framerate", "system:no framerate"],
      frames_presence: ["system:has frames", "system:no frames"],
      tags_presence: ["system:has tags", "system:untagged"],
      urls_presence: ["system:has urls", "system:no urls"],
      notes_presence: ["system:has notes", "system:no notes"],
      file_relationship_quality: [
        "system:is the best quality file of its duplicate group",
        "system:is not the best quality file of its duplicate group",
      ],
    };

    const [hasLabel, hasNotLabel] = fieldLabels[field];
    return operator === "has" || operator === "is" ? hasLabel : hasNotLabel;
  }

  // Rating fields
  if (isRatingFieldName(field)) {
    if (operator === "has") {
      return getHasRatingSystemTag(field);
    }
    if (operator === "has_not") {
      return getNoRatingSystemTag(field);
    }
    // Like/dislike ratings use "liked"/"disliked" as values
    if (value === "liked" || value === "disliked") {
      const ratingVal = value === "liked" ? "like" : "dislike";
      return `${getRatingSystemTag(field)} = ${ratingVal}`;
    }
    if (!hasRuleValue(value)) {
      return options.allowIncomplete ? incompleteRuleToSearchTag(rule) : null;
    }
    return `${getRatingSystemTag(field)} ${operator} ${value}`;
  }

  // Comparison / value fields
  if (!hasRuleValue(value)) {
    return options.allowIncomplete ? incompleteRuleToSearchTag(rule) : null;
  }

  const viewingStatsPrefix = getSearchViewingStatsPrefix(rule);
  if (viewingStatsPrefix) {
    return `${viewingStatsPrefix} ${operator} ${value}`;
  }

  switch (field) {
    case "width":
      return `system:width ${operator} ${value}`;
    case "height":
      return `system:height ${operator} ${value}`;
    case "ratio":
      return `system:ratio ${operator} ${value}`;
    case "num_pixels":
      return `system:num pixels ${operator} ${value}`;
    case "filesize":
      return `system:filesize ${operator} ${value}`;
    case "limit":
      return `system:limit = ${value}`;
    case "filetype":
      return `system:filetype ${operator} ${value}`;
    case "num_tags":
      return `system:number of tags ${operator} ${value}`;
    case "num_namespace_tags": {
      const namespace = getRuleTagNamespace(rule);
      return namespace
        ? `system:number of ${namespace} tags ${operator} ${value}`
        : options.allowIncomplete
          ? incompleteRuleToSearchTag(rule)
          : null;
    }
    case "tag_as_number": {
      const namespace = getRuleTagNamespace(rule);
      return namespace
        ? `system:tag as number ${namespace} ${operator} ${value}`
        : options.allowIncomplete
          ? incompleteRuleToSearchTag(rule)
          : null;
    }
    case "num_words":
      return `system:number of words ${operator} ${value}`;
    case "duration_value":
      return `system:duration ${operator} ${value}`;
    case "framerate":
      return `system:framerate ${operator} ${value}`;
    case "file_service":
      return `system:file service ${normalizeFileServiceOperator(operator)} ${value}`;
    case "num_urls":
      return `system:number of urls ${operator} ${value}`;
    case "num_notes":
      return `system:number of notes ${operator} ${value}`;
    case "num_frames":
      return `system:number of frames ${operator} ${value}`;
    case "import_time":
      return `system:import time ${operator} ${value}`;
    case "modified_time":
      return `system:modified time ${operator} ${value}`;
    case "archived_time":
      return `system:archived time ${operator} ${value}`;
    case "last_viewed_time":
      return `system:last viewed time ${operator} ${value}`;
    case "hash":
      return `system:hash ${operator} ${value}`;
    case "similar_to": {
      const hash = getRuleSimilarHash(rule);
      return hash && /^\d+$/.test(String(value))
        ? `system:similar to ${hash} with distance ${value}`
        : options.allowIncomplete
          ? incompleteRuleToSearchTag(rule)
          : null;
    }
    case "url_exact":
      return operator === "has"
        ? `system:has url ${value}`
        : `system:does not have url ${value}`;
    case "url_regex":
      return operator === "has"
        ? `system:has url matching regex ${value}`
        : `system:does not have url matching regex ${value}`;
    case "url_domain":
      return operator === "has"
        ? `system:has url with domain ${value}`
        : `system:does not have url with domain ${value}`;
    case "note_name":
      return operator === "has"
        ? `system:has note with name "${value}"`
        : `system:does not have note with name "${value}"`;
    case "num_file_relationships": {
      const relationshipType = getRuleFileRelationshipType(rule);
      return relationshipType === null
        ? options.allowIncomplete
          ? incompleteRuleToSearchTag(rule)
          : null
        : `system:number of file relationships ${operator} ${value} ${relationshipType}`;
    }
    default:
      return null;
  }
}

function normalizeFileServiceOperator(operator: string): string {
  return operator === "=" ? "is currently in" : operator;
}

/**
 * Convert a react-querybuilder tree into HydrusTagSearch.
 *
 * Hydrus search format: `Array<string | Array<string>>`
 * - Top-level entries are ANDed
 * - Inner arrays are ORed
 *
 * Query builder invariant: root group is AND, nested groups are OR, and groups
 * are only nested one level deep.
 */
export function queryToHydrusSearch(query: RuleGroupType): HydrusTagSearch {
  invariant(
    query.combinator === "and",
    "Search query root group must use AND combinator.",
  );

  const result: HydrusTagSearch = [];

  for (const ruleOrGroup of query.rules) {
    if ("rules" in ruleOrGroup) {
      const nested = ruleOrGroup;
      invariant(
        nested.combinator === "or",
        "Search query nested groups must use OR combinator.",
      );

      const orTags: Array<string> = [];
      collectTags(nested, orTags);
      if (orTags.length > 0) {
        result.push(orTags.length === 1 ? orTags[0] : orTags);
      }
    } else {
      const tag = ruleToSearchTag(ruleOrGroup);
      if (tag) result.push(tag);
    }
  }

  return result;
}

/** Recursively collect all tags from a group (flattened). */
function collectTags(group: RuleGroupType, out: Array<string>): void {
  for (const ruleOrGroup of group.rules) {
    invariant(
      !("rules" in ruleOrGroup),
      "Search query OR groups cannot contain nested groups.",
    );

    const tag = ruleToSearchTag(ruleOrGroup);
    if (tag) out.push(tag);
  }
}
