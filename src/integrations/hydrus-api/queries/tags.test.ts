// Copyright 2026 hyAway contributors
// SPDX-License-Identifier: Apache-2.0

import { describe, expect, it } from "vitest";
import { ContentUpdateAction, TagStatus } from "../models";
import {
  applyStorageTagChange,
  getTagActionStateChange,
  resolveTagSiblingsAndParents,
} from "./tags";
import type { FileMetadata, GetSiblingsAndParentsResponse } from "../models";

function metadata(currentTags?: Array<string>): FileMetadata {
  return {
    file_id: 1,
    tags:
      currentTags == null
        ? undefined
        : {
            localTags: {
              display_tags: {},
              storage_tags: {
                [TagStatus.CURRENT]: currentTags,
              },
            },
          },
  } as FileMetadata;
}

describe("tag metadata helpers", () => {
  it("marks add missing tag as a state change", () => {
    const result = getTagActionStateChange(
      metadata(["creator:alice"]),
      "localTags",
      "series:example",
      ContentUpdateAction.ADD,
    );

    expect(result).toEqual({ hasTag: false, changed: true });
  });

  it("marks add existing tag as a no-op", () => {
    const result = getTagActionStateChange(
      metadata(["series:example"]),
      "localTags",
      "series:example",
      ContentUpdateAction.ADD,
    );

    expect(result).toEqual({ hasTag: true, changed: false });
  });

  it("marks remove existing tag as a state change", () => {
    const result = getTagActionStateChange(
      metadata(["series:example"]),
      "localTags",
      "series:example",
      ContentUpdateAction.DELETE,
    );

    expect(result).toEqual({ hasTag: true, changed: true });
  });

  it("marks remove absent tag as a no-op", () => {
    const result = getTagActionStateChange(
      metadata(["creator:alice"]),
      "localTags",
      "series:example",
      ContentUpdateAction.DELETE,
    );

    expect(result).toEqual({ hasTag: false, changed: false });
  });

  it("handles missing tag metadata without throwing", () => {
    const result = getTagActionStateChange(
      metadata(),
      "localTags",
      "series:example",
      ContentUpdateAction.DELETE,
    );

    expect(result).toEqual({ hasTag: false, changed: false });
  });

  it("applies add changes to current storage tags", () => {
    const original = metadata(["creator:alice"]);

    const next = applyStorageTagChange(
      original,
      "localTags",
      "series:example",
      ContentUpdateAction.ADD,
    );

    expect(next).not.toBe(original);
    expect(next.tags?.localTags.storage_tags[TagStatus.CURRENT]).toEqual([
      "creator:alice",
      "series:example",
    ]);
  });

  it("applies remove changes to current storage tags", () => {
    const original = metadata(["creator:alice", "series:example"]);

    const next = applyStorageTagChange(
      original,
      "localTags",
      "series:example",
      ContentUpdateAction.DELETE,
    );

    expect(next).not.toBe(original);
    expect(next.tags?.localTags.storage_tags[TagStatus.CURRENT]).toEqual([
      "creator:alice",
    ]);
  });

  it("returns original metadata for no-op changes", () => {
    const original = metadata(["series:example"]);

    const next = applyStorageTagChange(
      original,
      "localTags",
      "series:example",
      ContentUpdateAction.ADD,
    );

    expect(next).toBe(original);
  });
});

describe("resolveTagSiblingsAndParents", () => {
  const baseResponse: GetSiblingsAndParentsResponse = {
    version: 70,
    hydrus_version: 600,
    tags: {
      "character:samus": {
        allKnown: {
          siblings: ["character:samus", "samus aran", "character:samus aran"],
          ideal_tag: "character:samus aran",
          ancestors: ["series:metroid", "character:samus", "female"],
          descendants: ["character:zero suit samus"],
        },
        localTags: {
          siblings: ["character:samus"],
          ideal_tag: "character:samus",
          ancestors: ["bounty hunter"],
          descendants: [],
        },
      },
    },
  };

  it("prefers the all known tags service, excludes self, and places ideal sibling first", () => {
    expect(
      resolveTagSiblingsAndParents(baseResponse, "character:samus", "allKnown"),
    ).toEqual({
      parents: ["series:metroid", "female"],
      siblings: ["character:samus aran", "samus aran"],
      idealTag: "character:samus aran",
    });
  });

  it("falls back to merging all services when all known tags service is unavailable", () => {
    expect(
      resolveTagSiblingsAndParents(baseResponse, "character:samus"),
    ).toEqual({
      parents: ["series:metroid", "bounty hunter", "female"],
      siblings: ["character:samus aran", "samus aran"],
      idealTag: "character:samus aran",
    });
  });

  it("matches cleaned tag keys returned by Hydrus", () => {
    expect(
      resolveTagSiblingsAndParents(baseResponse, "Character:Samus", "allKnown"),
    ).toEqual({
      parents: ["series:metroid", "female"],
      siblings: ["character:samus aran", "samus aran"],
      idealTag: "character:samus aran",
    });
  });

  it("returns empty arrays when response is undefined", () => {
    expect(resolveTagSiblingsAndParents(undefined, "character:samus")).toEqual({
      parents: [],
      siblings: [],
    });
  });
});
