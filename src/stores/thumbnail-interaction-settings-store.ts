// Copyright 2026 hyAway contributors
// SPDX-License-Identifier: Apache-2.0

import { create } from "zustand";
import { createJSONStorage, persist } from "zustand/middleware";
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
  | "trash"
  | "scratchpad"
  | "newReview"
  | "addToReview"
  | "hideFromView";
export type ThumbnailUtilityCommandType = "clearViews" | "clearViewtime";
export type ThumbnailCommandType =
  ThumbnailSimpleCommandType | "rating" | "tag";

export type ThumbnailUnassignedAction = { type: "none" };
export type ThumbnailNavigationAction = { type: "open" };
export type ThumbnailPopupAction = { type: "contextMenu" };
export type ThumbnailRatingAction = {
  type: "rating";
  operation?: RatingOperationDraft;
};
export type ThumbnailTagAction = { type: "tag"; operation?: TagOperationDraft };
export type ThumbnailCommandAction =
  | { type: ThumbnailSimpleCommandType }
  | ThumbnailRatingAction
  | ThumbnailTagAction;

export type ThumbnailButtonAction =
  | ThumbnailNavigationAction
  | { type: Exclude<ThumbnailSimpleCommandType, "newReview" | "addToReview"> }
  | ThumbnailRatingAction
  | ThumbnailTagAction;

export type ThumbnailAction =
  ThumbnailUnassignedAction | ThumbnailPopupAction | ThumbnailButtonAction;

export interface ThumbnailActionButton {
  id: string;
  action: ThumbnailButtonAction;
}

export interface ThumbnailInteractionBindings {
  primary: ThumbnailAction;
  secondary: ThumbnailAction;
  buttons: Array<ThumbnailActionButton>;
}

export interface ThumbnailInteractionProfile {
  id: string;
  name: string;
  bindings: ThumbnailInteractionBindings;
}

export const DEFAULT_THUMBNAIL_INTERACTION_PROFILE_ID = "default";
const STORAGE_KEY = "hyaway-thumbnail-interaction-settings";

function createDefaultProfileState() {
  const id = DEFAULT_THUMBNAIL_INTERACTION_PROFILE_ID;
  return {
    activeProfileId: id,
    profiles: {
      [id]: {
        id,
        name: "Default",
        bindings: {
          primary: { type: "open" },
          secondary: { type: "contextMenu" },
          buttons: [],
        } satisfies ThumbnailInteractionBindings,
      },
    },
  };
}

interface ThumbnailInteractionSettingsState {
  activeProfileId: string;
  profiles: Record<string, ThumbnailInteractionProfile>;
  actions: {
    setPrimaryAction: (action: ThumbnailAction) => void;
    setSecondaryAction: (action: ThumbnailAction) => void;
    addButton: (action: ThumbnailButtonAction) => void;
    setButtonAction: (id: string, action: ThumbnailButtonAction) => void;
    removeButton: (id: string) => void;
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
            setPrimaryAction: (primary) =>
              updateBindings((bindings) => ({ ...bindings, primary })),
            setSecondaryAction: (secondary) =>
              updateBindings((bindings) => ({ ...bindings, secondary })),
            addButton: (action) =>
              updateBindings((bindings) => ({
                ...bindings,
                buttons: [...bindings.buttons, { id: generateID(), action }],
              })),
            setButtonAction: (id, action) =>
              updateBindings((bindings) => ({
                ...bindings,
                buttons: bindings.buttons.map((binding) =>
                  binding.id === id ? { ...binding, action } : binding,
                ),
              })),
            removeButton: (id) =>
              updateBindings((bindings) => ({
                ...bindings,
                buttons: bindings.buttons.filter(
                  (binding) => binding.id !== id,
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
        storage: createJSONStorage(() => localStorage),
        partialize: ({ actions, ...state }) => state,
      },
    ),
  );

export const useActiveThumbnailInteractionProfile = () =>
  useThumbnailInteractionSettingsStore(getActiveProfile);

export const useThumbnailPrimaryAction = () =>
  useThumbnailInteractionSettingsStore(
    (state) => getActiveProfile(state).bindings.primary,
  );

export const useThumbnailSecondaryAction = () =>
  useThumbnailInteractionSettingsStore(
    (state) => getActiveProfile(state).bindings.secondary,
  );

export const useThumbnailActionBindings = () =>
  useThumbnailInteractionSettingsStore(
    (state) => getActiveProfile(state).bindings,
  );

export const useThumbnailActionButtons = () =>
  useThumbnailInteractionSettingsStore(
    (state) => getActiveProfile(state).bindings.buttons,
  );

export const useThumbnailInteractionSettingsActions = () =>
  useThumbnailInteractionSettingsStore((state) => state.actions);

setupCrossTabSync(useThumbnailInteractionSettingsStore);
