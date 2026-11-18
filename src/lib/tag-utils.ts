// Copyright 2026 hyAway contributors
// SPDX-License-Identifier: Apache-2.0

/**
 * Gather selectable namespaces from Hydrus colors and sort presets.
 */
export function getConfiguredNamespaces(
  namespaceColors: Record<string, unknown>,
  namespaceSorts: ReadonlyArray<{ namespaces: ReadonlyArray<string> }>,
): Array<string> {
  return Array.from(
    new Set(
      [
        ...Object.keys(namespaceColors),
        ...namespaceSorts.flatMap((sort) => sort.namespaces),
      ]
        .map((value) => value.trim().toLowerCase())
        .filter((value) => value && value !== "null" && !value.includes(":")),
    ),
  ).sort((a, b) => a.localeCompare(b));
}

/**
 * Parse a display tag into namespace and tag parts.
 */
export function parseTag(displayTag: string): {
  namespace: string;
  tag: string;
  negated: boolean;
} {
  const negated = displayTag.startsWith("-");
  const normalized = negated ? displayTag.slice(1) : displayTag;
  const idx = normalized.indexOf(":");
  if (idx === -1) {
    return { namespace: "", tag: normalized, negated };
  }
  return {
    namespace: normalized.slice(0, idx),
    tag: normalized.slice(idx + 1),
    negated,
  };
}

/**
 * Compare two tags for sorting.
 * Namespaced tags come first, then sorted by namespace, then by tag name.
 */
export function compareTags(
  a: { namespace: string; tag: string },
  b: { namespace: string; tag: string },
): number {
  const aHasNamespace = a.namespace !== "";
  const bHasNamespace = b.namespace !== "";

  // Namespaced tags first
  if (aHasNamespace !== bHasNamespace) return aHasNamespace ? -1 : 1;

  // Sort by namespace
  if (aHasNamespace) {
    const nsCompare = a.namespace.localeCompare(b.namespace);
    if (nsCompare !== 0) return nsCompare;
  }

  // Sort by tag name
  return a.tag.localeCompare(b.tag);
}

/**
 * Compare two tag strings for sorting.
 */
export function compareTagStrings(a: string, b: string): number {
  return compareTags(parseTag(a), parseTag(b));
}
