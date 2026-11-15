// Copyright 2026 hyAway contributors
// SPDX-License-Identifier: Apache-2.0

import { create } from "zustand";
import { createJSONStorage, persist } from "zustand/middleware";
import { useShallow } from "zustand/shallow";
import { generateID } from "@react-querybuilder/core";
import type { RatingOperationDraft } from "@/lib/file-rating-operations";
import type { TagOperationDraft } from "@/lib/file-tag-operations";
import { setupCrossTabSync } from "@/lib/cross-tab-sync";

export type ThumbnailSimpleCommandType =
  | "openInNewTab"
  | "download"
  | "openOriginal"
  | "openThumbnail"
  | "archive"
  | "unarchive"
  | "trash"
  | "undelete"
  | "scratchpad"
  | "newReview"
  | "addToReview"
  | "hideFromView"
  | "clearViews"
  | "clearViewtime";
export type ThumbnailCommandType =
  ThumbnailSimpleCommandType | "rating" | "tag";

export type ThumbnailUnassignedAction = { type: "none" };
export type ThumbnailNavigationAction = { type: "open" };
export type ThumbnailPopupAction = { type: "contextMenu" | "ratings" };
export type ThumbnailRatingAction = {
  type: "rating";
  operation?: RatingOperationDraft;
};
export type ThumbnailTagAction = { type: "tag"; operation?: TagOperationDraft };
export type ThumbnailCommandAction =
  | { type: ThumbnailSimpleCommandType }
  | ThumbnailRatingAction
  | ThumbnailTagAction;

export type ThumbnailAction =
  | ThumbnailUnassignedAction
  | ThumbnailNavigationAction
  | ThumbnailPopupAction
  | ThumbnailCommandAction;

export interface ThumbnailActionBinding {
  id: string;
  trigger: "primary" | "secondary" | "button";
  action: ThumbnailAction;
}

export interface ThumbnailInteractionBindings {
  actions: Array<ThumbnailActionBinding>;
}

export interface ThumbnailInteractionProfile {
  id: string;
  name: string;
  bindings: ThumbnailInteractionBindings;
}

export const DEFAULT_THUMBNAIL_INTERACTION_PROFILE_ID = "default";
const STORAGE_KEY = "hyaway-thumbnail-interaction-settings";

function createDefaultProfileState(
  secondaryAction: ThumbnailAction = { type: "contextMenu" },
) {
  const id = DEFAULT_THUMBNAIL_INTERACTION_PROFILE_ID;
  return {
    activeProfileId: id,
    profiles: {
      [id]: {
        id,
        name: "Default",
        bindings: {
          actions: [
            { id: "primary", trigger: "primary", action: { type: "open" } },
            { id: "secondary", trigger: "secondary", action: secondaryAction },
          ],
        } satisfies ThumbnailInteractionBindings,
      },
    },
  };
}

function migrateLegacyContextMenuPreference() {
  if (
    typeof localStorage === "undefined" ||
    localStorage.getItem(STORAGE_KEY)
  ) {
    return;
  }
  const raw = localStorage.getItem("hyaway-gallery-settings");
  if (!raw) return;
  const { state } = JSON.parse(raw) as {
    state?: { enableContextMenu?: boolean };
  };
  if (typeof state?.enableContextMenu !== "boolean") return;

  // Copy the committed preference without rewriting gallery settings.
  localStorage.setItem(
    STORAGE_KEY,
    JSON.stringify({
      version: 0,
      state: {
        ...createDefaultProfileState({
          type: state.enableContextMenu ? "contextMenu" : "none",
        }),
      },
    }),
  );
}

migrateLegacyContextMenuPreference();

interface ThumbnailInteractionSettingsState {
  activeProfileId: string;
  profiles: Record<string, ThumbnailInteractionProfile>;
  actions: {
    setAction: (id: string, action: ThumbnailAction) => void;
    addAction: (action: ThumbnailAction) => void;
    removeAction: (id: string) => void;
    reset: () => void;
  };
}

function getActiveProfile(
  state: Pick<
    ThumbnailInteractionSettingsState,
    "profiles" | "activeProfileId"
  >,
) {
  return state.profiles[state.activeProfileId];
}

const useThumbnailInteractionSettingsStore =
  create<ThumbnailInteractionSettingsState>()(
    persist(
      (set) => {
        const updateBindings = (
          update: (
            bindings: ThumbnailInteractionBindings,
          ) => ThumbnailInteractionBindings,
        ) => {
          set((state) => {
            const profile = getActiveProfile(state);
            return {
              profiles: {
                ...state.profiles,
                [profile.id]: {
                  ...profile,
                  bindings: update(profile.bindings),
                },
              },
            };
          });
        };

        return {
          ...createDefaultProfileState(),
          actions: {
            addAction: (action) =>
              updateBindings((bindings) => ({
                ...bindings,
                actions: [
                  ...bindings.actions,
                  { id: generateID(), trigger: "button", action },
                ],
              })),
            setAction: (id, action) =>
              updateBindings((bindings) => ({
                ...bindings,
                actions: bindings.actions.map((binding) =>
                  binding.id === id ? { ...binding, action } : binding,
                ),
              })),
            removeAction: (id) =>
              updateBindings((bindings) => ({
                ...bindings,
                actions: bindings.actions.filter(
                  (binding) =>
                    binding.id !== id || binding.trigger !== "button",
                ),
              })),
            reset: () =>
              set({
                ...createDefaultProfileState(),
              }),
          },
        };
      },
      {
        name: STORAGE_KEY,
        version: 0,
        storage: createJSONStorage(() => localStorage),
        partialize: ({ actions, ...state }) => state,
      },
    ),
  );

export const useActiveThumbnailInteractionProfile = () =>
  useThumbnailInteractionSettingsStore(getActiveProfile);

export const useThumbnailPrimaryAction = () =>
  useThumbnailInteractionSettingsStore((state) =>
    getRequiredAction(state, "primary"),
  );

export const useThumbnailSecondaryAction = () =>
  useThumbnailInteractionSettingsStore((state) =>
    getRequiredAction(state, "secondary"),
  );

export const useThumbnailActionBindings = () =>
  useThumbnailInteractionSettingsStore(
    (state) => getActiveProfile(state).bindings.actions,
  );

export const useThumbnailActionButtons = () =>
  useThumbnailInteractionSettingsStore(
    useShallow((state) =>
      getActiveProfile(state).bindings.actions.filter(
        (binding) => binding.trigger === "button",
      ),
    ),
  );

export const useThumbnailInteractionSettingsActions = () =>
  useThumbnailInteractionSettingsStore((state) => state.actions);

setupCrossTabSync(useThumbnailInteractionSettingsStore);

function getRequiredAction(
  state: ThumbnailInteractionSettingsState,
  trigger: "primary" | "secondary",
) {
  const binding = getActiveProfile(state).bindings.actions.find(
    (entry) => entry.trigger === trigger,
  );
  if (!binding)
    throw new Error(`Missing required thumbnail action: ${trigger}`);
  return binding.action;
}
