// Copyright 2026 hyAway contributors
// SPDX-License-Identifier: Apache-2.0

import { describe, expect, it } from "vitest";
import {
  getReviewUndoFileOperation,
  shouldHideFromViewAfterReviewAction,
} from "./review-file-actions";
import type { PreviousFileState } from "@/stores/review-queue-store";
import type { ReviewFileAction } from "@/stores/review-settings-store";

describe("getReviewUndoFileOperation", () => {
  it("rejects unsupported actions instead of choosing Untrash", () => {
    expect(() => {
      // @ts-expect-error Exercise unsupported runtime input and keep the action type narrow.
      getReviewUndoFileOperation("rotate", "inbox", true);
    }).toThrow("Unhandled review file action or state: rotate");
  });

  it("rejects unsupported legacy states instead of interpreting them as known states", () => {
    expect(() => {
      // @ts-expect-error Exercise unsupported persisted state.
      getReviewUndoFileOperation("archive", "restored");
    }).toThrow("Unhandled review file action or state: restored");
  });

  it.each([
    ["archive", "inbox", "unarchive"],
    ["archive", "archived", undefined],
    ["archive", "trashed", "unarchive"],
    ["archive", null, "unarchive"],
    ["trash", "inbox", "untrash"],
    ["trash", "archived", "untrash"],
    ["trash", "trashed", undefined],
    ["trash", null, "untrash"],
    ["skip", "inbox", undefined],
    ["undo", "inbox", undefined],
  ] satisfies Array<[ReviewFileAction, PreviousFileState, string | undefined]>)(
    "preserves legacy undo for %s from %s",
    (action, state, expected) => {
      expect(getReviewUndoFileOperation(action, state)).toBe(expected);
    },
  );

  it("never reverses a refused or unchanged operation", () => {
    expect(
      getReviewUndoFileOperation("archive", "inbox", false),
    ).toBeUndefined();
    expect(
      getReviewUndoFileOperation("trash", "archived", false),
    ).toBeUndefined();
  });

  it("uses the actual dispatch decision instead of a coarse trash/inbox state", () => {
    expect(
      getReviewUndoFileOperation("archive", "trashed", false),
    ).toBeUndefined();
    expect(getReviewUndoFileOperation("archive", "trashed", true)).toBe(
      "unarchive",
    );
    expect(getReviewUndoFileOperation("trash", "inbox", true)).toBe("untrash");
  });
});

describe("shouldHideFromViewAfterReviewAction", () => {
  it("does not hide any action when hiding filtered files is disabled", () => {
    const options = {
      hideFilteredFiles: false,
      hideFilteredFilesEvenWhenSkipped: true,
    };
    for (const action of ["archive", "trash", "skip", "undo"] as const) {
      expect(shouldHideFromViewAfterReviewAction(action, options)).toBe(false);
    }
  });

  it("hides archive and trash decisions when hiding filtered files is enabled", () => {
    const options = {
      hideFilteredFiles: true,
      hideFilteredFilesEvenWhenSkipped: false,
    };
    expect(shouldHideFromViewAfterReviewAction("archive", options)).toBe(true);
    expect(shouldHideFromViewAfterReviewAction("trash", options)).toBe(true);
  });

  it("uses the skip-specific option for skip decisions but never hides undo", () => {
    for (const hideSkipped of [false, true]) {
      const options = {
        hideFilteredFiles: true,
        hideFilteredFilesEvenWhenSkipped: hideSkipped,
      };
      expect(shouldHideFromViewAfterReviewAction("skip", options)).toBe(
        hideSkipped,
      );
      expect(shouldHideFromViewAfterReviewAction("undo", options)).toBe(false);
    }
  });
});
