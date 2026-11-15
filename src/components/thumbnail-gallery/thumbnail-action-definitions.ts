// Copyright 2026 hyAway contributors
// SPDX-License-Identifier: Apache-2.0

import {
  IconArchive,
  IconArchiveOff,
  IconCards,
  IconCircleOff,
  IconClockX,
  IconEyeOff,
  IconFileDownload,
  IconFileText,
  IconGhost2,
  IconHeart,
  IconList,
  IconPhoto,
  IconTag,
  IconTrash,
  IconTrashOff,
} from "@tabler/icons-react";
import type { Icon } from "@tabler/icons-react";
import type {
  ThumbnailAction,
  ThumbnailCommandType,
} from "@/stores/thumbnail-interaction-settings-store";

export const THUMBNAIL_RUNTIME_FAMILIES = [
  "management",
  "opening",
  "scratchpad",
  "statistics",
  "review",
  "ratings",
  "tags",
] as const;
export type ThumbnailRuntimeFamily =
  (typeof THUMBNAIL_RUNTIME_FAMILIES)[number];

type ActionBehavior<T extends ThumbnailAction["type"]> =
  T extends ThumbnailCommandType
    ? {
        presentation: "command";
        family: ThumbnailRuntimeFamily;
        activation: "binding";
      }
    : T extends "ratings"
      ? {
          presentation: "controls";
          family: "ratings";
          activation: "onServiceOpen";
        }
      : T extends "contextMenu"
        ? {
            presentation: "menu";
            family: "fileActions";
            activation: "onOpen";
            requires: ReadonlyArray<ThumbnailRuntimeFamily>;
          }
        : T extends "open"
          ? {
              presentation: "link";
              family: "navigation";
              activation: "onInvoke";
            }
          : T extends "none"
            ? { presentation: "none"; family: null; activation: "never" }
            : never;

type ThumbnailActionDefinitions = {
  [T in ThumbnailAction["type"]]: {
    label: string;
    buttonLabel: string;
    icon: Icon;
  } & ActionBehavior<T>;
};

export const THUMBNAIL_ACTION_DEFINITIONS = {
  none: {
    label: "No action",
    buttonLabel: "No action",
    icon: IconCircleOff,
    presentation: "none",
    family: null,
    activation: "never",
  },
  open: {
    label: "Open file",
    buttonLabel: "Open file",
    icon: IconPhoto,
    presentation: "link",
    family: "navigation",
    activation: "onInvoke",
  },
  contextMenu: {
    label: "Open context menu",
    buttonLabel: "Open context menu",
    icon: IconList,
    presentation: "menu",
    family: "fileActions",
    activation: "onOpen",
    requires: ["management", "opening", "scratchpad", "statistics", "review"],
  },
  ratings: {
    label: "Ratings",
    buttonLabel: "Ratings",
    icon: IconHeart,
    presentation: "controls",
    family: "ratings",
    activation: "onServiceOpen",
  },
  rating: {
    label: "Rating action",
    buttonLabel: "Rating action",
    icon: IconHeart,
    presentation: "command",
    family: "ratings",
    activation: "binding",
  },
  tag: {
    label: "Tag action",
    buttonLabel: "Tag action",
    icon: IconTag,
    presentation: "command",
    family: "tags",
    activation: "binding",
  },
  openInNewTab: {
    label: "Open in new tab",
    buttonLabel: "Open in new tab",
    icon: IconFileText,
    presentation: "command",
    family: "opening",
    activation: "binding",
  },
  download: {
    label: "Download",
    buttonLabel: "Download",
    icon: IconFileDownload,
    presentation: "command",
    family: "opening",
    activation: "binding",
  },
  openOriginal: {
    label: "Open original file",
    buttonLabel: "Open original file",
    icon: IconPhoto,
    presentation: "command",
    family: "opening",
    activation: "binding",
  },
  openThumbnail: {
    label: "Open thumbnail",
    buttonLabel: "Open thumbnail",
    icon: IconPhoto,
    presentation: "command",
    family: "opening",
    activation: "binding",
  },
  archive: {
    label: "Archive",
    buttonLabel: "Archive",
    icon: IconArchive,
    presentation: "command",
    family: "management",
    activation: "binding",
  },
  unarchive: {
    label: "Unarchive",
    buttonLabel: "Unarchive",
    icon: IconArchiveOff,
    presentation: "command",
    family: "management",
    activation: "binding",
  },
  trash: {
    label: "Trash",
    buttonLabel: "Trash",
    icon: IconTrash,
    presentation: "command",
    family: "management",
    activation: "binding",
  },
  undelete: {
    label: "Undelete",
    buttonLabel: "Undelete",
    icon: IconTrashOff,
    presentation: "command",
    family: "management",
    activation: "binding",
  },
  scratchpad: {
    label: "Add to scratchpad",
    buttonLabel: "Add to scratchpad",
    icon: IconGhost2,
    presentation: "command",
    family: "scratchpad",
    activation: "binding",
  },
  newReview: {
    label: "New review from here",
    buttonLabel: "New review from here",
    icon: IconCards,
    presentation: "command",
    family: "review",
    activation: "binding",
  },
  addToReview: {
    label: "Add to review from here",
    buttonLabel: "Add to review from here",
    icon: IconCards,
    presentation: "command",
    family: "review",
    activation: "binding",
  },
  hideFromView: {
    label: "Hide from view",
    buttonLabel: "Hide from view",
    icon: IconEyeOff,
    presentation: "command",
    family: "review",
    activation: "binding",
  },
  clearViews: {
    label: "Clear API views",
    buttonLabel: "Clear API views",
    icon: IconClockX,
    presentation: "command",
    family: "statistics",
    activation: "binding",
  },
  clearViewtime: {
    label: "Clear API viewtime",
    buttonLabel: "Clear API viewtime",
    icon: IconClockX,
    presentation: "command",
    family: "statistics",
    activation: "binding",
  },
} satisfies ThumbnailActionDefinitions;

export type ThumbnailActionActivation =
  (typeof THUMBNAIL_ACTION_DEFINITIONS)[ThumbnailAction["type"]]["activation"];

export function isThumbnailActionType(
  value: unknown,
): value is ThumbnailAction["type"] {
  return (
    typeof value === "string" &&
    Object.hasOwn(THUMBNAIL_ACTION_DEFINITIONS, value)
  );
}
