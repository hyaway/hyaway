// Copyright 2026 hyAway contributors
// SPDX-License-Identifier: Apache-2.0

import {
  IconArchive,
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
} from "@tabler/icons-react";
import { createElement, lazy } from "react";
import { toast } from "sonner";
import type { Icon } from "@tabler/icons-react";
import type { ComponentType, ReactNode } from "react";
import type { FileAction } from "@/hooks/use-file-actions";
import type { ThumbnailActionRuntime } from "./thumbnail-item-actions-context";
import type {
  ThumbnailCommand,
  ThumbnailItemActionData,
} from "./use-thumbnail-item-actions";
import type {
  ThumbnailAction,
  ThumbnailCommandType,
} from "@/stores/thumbnail-interaction-settings-store";
import { getConfiguredRatingOperation } from "@/lib/file-rating-operations";
import { getConfiguredTagOperation } from "@/lib/file-tag-operations";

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

interface ActionContext {
  item: ThumbnailItemActionData;
  runtime: ThumbnailActionRuntime;
}

type ActionOf<T extends ThumbnailAction["type"]> = ThumbnailAction & {
  type: T;
};
type ActionResolution = Pick<FileAction, "onClick"> &
  Partial<Omit<FileAction, "onClick">> & { disabledReason?: string };
interface EditorProps<T extends ThumbnailAction = ThumbnailAction> {
  action: T;
  onChange: (action: T) => void;
}

type DefinitionInput<T extends ThumbnailAction["type"]> =
  ThumbnailActionDefinitions[T] & {
    create?: () => ActionOf<T>;
    editor?: ComponentType<EditorProps<ActionOf<T>>>;
    resolve?: (context: ActionContext, action: ActionOf<T>) => ActionResolution;
  };

type RegisteredAction<T extends ThumbnailAction["type"]> =
  ThumbnailActionDefinitions[T] & {
    type: T;
    create: () => ThumbnailAction;
    resolve?: (
      context: ActionContext,
      action: ThumbnailAction,
    ) => ThumbnailCommand;
    renderEditor?: (props: EditorProps) => ReactNode;
  };

function isActionOfType<T extends ThumbnailAction["type"]>(
  action: ThumbnailAction,
  type: T,
): action is ActionOf<T> {
  return action.type === type;
}

export function withThumbnailActionAvailability(
  action: FileAction,
  disabledReason?: string,
): ThumbnailCommand {
  const reason =
    disabledReason ??
    (action.disabled ? action.title : undefined) ??
    (action.isPending
      ? "This action is in progress."
      : action.disabled
        ? "This action is unavailable with the current permissions or API version."
        : undefined);
  return {
    ...action,
    disabled: Boolean(reason),
    disabledReason: reason,
    onClick: () => {
      if (reason) {
        toast.warning(reason);
        return;
      }
      action.onClick();
    },
  };
}

function defineAction<T extends ThumbnailCommandType>(
  type: T,
  definition: DefinitionInput<T> & {
    resolve: NonNullable<DefinitionInput<T>["resolve"]>;
  },
): RegisteredAction<T>;
function defineAction<
  T extends Exclude<ThumbnailAction["type"], ThumbnailCommandType>,
>(
  type: T,
  definition: DefinitionInput<T> & { resolve?: never },
): RegisteredAction<T>;
function defineAction<T extends ThumbnailAction["type"]>(
  type: T,
  definition: DefinitionInput<T>,
): RegisteredAction<T> {
  const resolver = definition.resolve;
  if (definition.presentation === "command" && !resolver)
    throw new Error(`Command definition requires a resolver: ${type}`);
  const Editor = definition.editor;
  return {
    ...definition,
    type,
    create: definition.create ?? (() => ({ type })),
    resolve: resolver
      ? (context, action) => {
          if (!isActionOfType(action, type))
            throw new Error(
              "Action definition does not match its configuration.",
            );
          const result = resolver(context, action);
          return withThumbnailActionAvailability(
            {
              id: type,
              label: definition.label,
              icon: definition.icon,
              ...result,
            },
            result.disabledReason,
          );
        }
      : undefined,
    renderEditor: Editor
      ? (props) => {
          if (!isActionOfType(props.action, type))
            throw new Error("Action editor does not match its configuration.");
          return createElement(Editor, {
            action: props.action,
            onChange: props.onChange,
          });
        }
      : undefined,
  };
}

function requireRuntime<T>(
  runtime: T | undefined,
  family: ThumbnailRuntimeFamily,
): T {
  if (!runtime) throw new Error(`Thumbnail runtime is not mounted: ${family}`);
  return runtime;
}

export function resolveThumbnailCommand(
  context: ActionContext,
  action: ThumbnailAction,
): ThumbnailCommand {
  const definition = THUMBNAIL_ACTION_DEFINITIONS[action.type];
  if (!definition.resolve)
    throw new Error("This thumbnail action is not a command.");
  return definition.resolve(context, action);
}

function unavailable(reason: string): ActionResolution {
  return { disabled: true, disabledReason: reason, onClick: () => {} };
}

function openingAction(
  context: ActionContext,
  id: string,
  reason: string,
): ActionResolution {
  const groups = requireRuntime(context.runtime.opening, "opening");
  if (
    id !== "open-details-new-tab" &&
    context.item.is_deleted &&
    !context.item.is_trashed
  )
    return unavailable(reason);
  const action = groups
    .flatMap((group) => group.actions)
    .find((entry) => entry.id === id);
  return action ?? unavailable(reason);
}

const RatingEditor = lazy(() =>
  import("@/components/settings/thumbnail-action-configuration-editor").then(
    (module) => ({ default: module.ThumbnailRatingActionEditor }),
  ),
);
const TagEditor = lazy(() =>
  import("@/components/settings/thumbnail-action-configuration-editor").then(
    (module) => ({ default: module.ThumbnailTagActionEditor }),
  ),
);

export const THUMBNAIL_ACTION_DEFINITIONS = {
  none: defineAction("none", {
    label: "No action",
    buttonLabel: "No action",
    icon: IconCircleOff,
    presentation: "none",
    family: null,
    activation: "never",
  }),
  open: defineAction("open", {
    label: "Open file",
    buttonLabel: "Open file",
    icon: IconPhoto,
    presentation: "link",
    family: "navigation",
    activation: "onInvoke",
  }),
  contextMenu: defineAction("contextMenu", {
    label: "Open context menu",
    buttonLabel: "Open context menu",
    icon: IconList,
    presentation: "menu",
    family: "fileActions",
    activation: "onOpen",
    requires: ["management", "opening", "scratchpad", "statistics", "review"],
  }),
  ratings: defineAction("ratings", {
    label: "Ratings",
    buttonLabel: "Ratings",
    icon: IconHeart,
    presentation: "controls",
    family: "ratings",
    activation: "onServiceOpen",
  }),
  rating: defineAction("rating", {
    label: "Rating action",
    buttonLabel: "Rating action",
    icon: IconHeart,
    presentation: "command",
    family: "ratings",
    activation: "binding",

    editor: RatingEditor,
    resolve: ({ runtime, item }, action) => {
      const ratings = requireRuntime(runtime.ratings, "ratings");
      const operation = getConfiguredRatingOperation(action.operation);
      if ("error" in operation) return unavailable(operation.error);
      const label =
        operation.type === "adjust"
          ? operation.delta === 1
            ? "Increment"
            : "Decrement"
          : operation.value === null
            ? "Clear rating"
            : operation.value === true
              ? "Like"
              : operation.value === false
                ? "Dislike"
                : `Set rating to ${operation.value}`;
      return {
        label: `${label} · ${ratings.getServiceName(operation.serviceKey) ?? operation.serviceKey}`,
        disabledReason: ratings.getError(operation, item.file_id),
        onClick: () => {
          ratings.setRating(operation, item.file_id);
        },
      };
    },
  }),
  tag: defineAction("tag", {
    label: "Tag action",
    buttonLabel: "Tag action",
    icon: IconTag,
    presentation: "command",
    family: "tags",
    activation: "binding",

    editor: TagEditor,
    resolve: ({ runtime, item }, action) => {
      const tags = requireRuntime(runtime.tags, "tags");
      const operation = getConfiguredTagOperation(action.operation);
      if ("error" in operation) return unavailable(operation.error);
      return {
        label: `${operation.type === "add" ? "Add" : "Remove"} tag: ${operation.tag} · ${tags.getServiceName(operation.serviceKey) ?? operation.serviceKey}`,
        disabledReason: tags.getError(operation, item.file_id),
        onClick: () => {
          tags.updateTag(operation, item.file_id);
        },
      };
    },
  }),
  openInNewTab: defineAction("openInNewTab", {
    label: "Open in new tab",
    buttonLabel: "Open in new tab",
    icon: IconFileText,
    presentation: "command",
    family: "opening",
    activation: "binding",

    resolve: (context) =>
      openingAction(
        context,
        "open-details-new-tab",
        "Opening this file in a new tab is unavailable.",
      ),
  }),
  download: defineAction("download", {
    label: "Download",
    buttonLabel: "Download",
    icon: IconFileDownload,
    presentation: "command",
    family: "opening",
    activation: "binding",

    resolve: (context) =>
      openingAction(
        context,
        "download",
        "This file is not available to download.",
      ),
  }),
  openOriginal: defineAction("openOriginal", {
    label: "Open original file",
    buttonLabel: "Open original file",
    icon: IconPhoto,
    presentation: "command",
    family: "opening",
    activation: "binding",

    resolve: (context) =>
      openingAction(
        context,
        "open-new-tab",
        "The original file is unavailable.",
      ),
  }),
  openThumbnail: defineAction("openThumbnail", {
    label: "Open thumbnail",
    buttonLabel: "Open thumbnail",
    icon: IconPhoto,
    presentation: "command",
    family: "opening",
    activation: "binding",

    resolve: (context) =>
      openingAction(context, "view-thumbnail", "The thumbnail is unavailable."),
  }),
  archive: defineAction("archive", {
    label: "Archive / Unarchive",
    buttonLabel: "Archive / Unarchive",
    icon: IconArchive,
    presentation: "command",
    family: "management",
    activation: "binding",

    resolve: ({ runtime }) =>
      requireRuntime(runtime.management, "management").bind((file) =>
        file.is_inbox === undefined
          ? undefined
          : file.is_inbox
            ? "archive"
            : "unarchive",
      ),
  }),
  trash: defineAction("trash", {
    label: "Trash / Undelete",
    buttonLabel: "Trash / Undelete",
    icon: IconTrash,
    presentation: "command",
    family: "management",
    activation: "binding",

    resolve: ({ runtime }) =>
      requireRuntime(runtime.management, "management").bind((file) =>
        file.is_trashed === undefined
          ? undefined
          : file.is_trashed
            ? "untrash"
            : "trash",
      ),
  }),
  scratchpad: defineAction("scratchpad", {
    label: "Add to scratchpad",
    buttonLabel: "Add to scratchpad",
    icon: IconGhost2,
    presentation: "command",
    family: "scratchpad",
    activation: "binding",

    resolve: ({ runtime, item }) => {
      if (item.is_deleted && !item.is_trashed)
        return unavailable("This file cannot be sent to the scratchpad.");
      return (
        requireRuntime(runtime.scratchpad, "scratchpad").find(
          (entry) => entry.id === "add-to-scratchpad",
        ) ?? unavailable("This file cannot be sent to the scratchpad.")
      );
    },
  }),
  newReview: defineAction("newReview", {
    label: "New review from here",
    buttonLabel: "New review from here",
    icon: IconCards,
    presentation: "command",
    family: "review",
    activation: "binding",

    resolve: ({ runtime }) =>
      requireRuntime(runtime.review, "review").commands.newReview,
  }),
  addToReview: defineAction("addToReview", {
    label: "Add to review from here",
    buttonLabel: "Add to review from here",
    icon: IconCards,
    presentation: "command",
    family: "review",
    activation: "binding",

    resolve: ({ runtime }) =>
      requireRuntime(runtime.review, "review").commands.addToReview,
  }),
  hideFromView: defineAction("hideFromView", {
    label: "Hide from view",
    buttonLabel: "Hide from view",
    icon: IconEyeOff,
    presentation: "command",
    family: "review",
    activation: "binding",

    resolve: ({ runtime }) =>
      requireRuntime(runtime.review, "review").commands.hideFromView,
  }),
  clearViews: defineAction("clearViews", {
    label: "Clear API views",
    buttonLabel: "Clear API views",
    icon: IconClockX,
    presentation: "command",
    family: "statistics",
    activation: "binding",

    resolve: ({ runtime }) =>
      requireRuntime(runtime.statistics, "statistics").clearViews,
  }),
  clearViewtime: defineAction("clearViewtime", {
    label: "Clear API viewtime",
    buttonLabel: "Clear API viewtime",
    icon: IconClockX,
    presentation: "command",
    family: "statistics",
    activation: "binding",

    resolve: ({ runtime }) =>
      requireRuntime(runtime.statistics, "statistics").clearViewtime,
  }),
} satisfies { [T in ThumbnailAction["type"]]: RegisteredAction<T> };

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
