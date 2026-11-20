// Copyright 2026 hyAway contributors
// SPDX-License-Identifier: Apache-2.0

import { create } from "zustand";
import { createJSONStorage, persist } from "zustand/middleware";
import { generateID } from "@react-querybuilder/core";
import { arrayMove } from "@dnd-kit/helpers";
import { setupCrossTabSync } from "@/lib/cross-tab-sync";
import type { QuickAction, QuickActionButton } from "@/lib/quick-actions";

interface QuickActionsProfile {
  id: string;
  name: string;
  buttons: Array<QuickActionButton>;
}

interface QuickActionsState {
  activeProfileId: string;
  profiles: Record<string, QuickActionsProfile>;
  actions: {
    addButton: (action: QuickAction) => void;
    setButtonAction: (id: string, action: QuickAction) => void;
    removeButton: (id: string) => void;
    moveButton: (id: string, toIndex: number) => void;
    reset: () => void;
  };
}

function defaultProfileState() {
  return {
    activeProfileId: "default",
    profiles: {
      default: { id: "default", name: "Default", buttons: [] },
    },
  };
}

function getActiveProfile(
  state: Pick<QuickActionsState, "profiles" | "activeProfileId">,
) {
  return state.profiles[state.activeProfileId];
}

const useQuickActionsStore = create<QuickActionsState>()(
  persist(
    (set) => {
      const updateButtons = (
        update: (buttons: Array<QuickActionButton>) => Array<QuickActionButton>,
      ) =>
        set((state) => {
          const profile = getActiveProfile(state);
          return {
            profiles: {
              ...state.profiles,
              [profile.id]: { ...profile, buttons: update(profile.buttons) },
            },
          };
        });

      return {
        ...defaultProfileState(),
        actions: {
          addButton: (action) =>
            updateButtons((buttons) => [
              ...buttons,
              { id: generateID(), action },
            ]),
          setButtonAction: (id, action) =>
            updateButtons((buttons) =>
              buttons.map((button) =>
                button.id === id ? { ...button, action } : button,
              ),
            ),
          removeButton: (id) =>
            updateButtons((buttons) =>
              buttons.filter((button) => button.id !== id),
            ),
          moveButton: (id, toIndex) =>
            updateButtons((buttons) => {
              const fromIndex = buttons.findIndex((button) => button.id === id);
              if (
                fromIndex === -1 ||
                !Number.isInteger(toIndex) ||
                toIndex < 0 ||
                toIndex >= buttons.length
              )
                throw new RangeError("Invalid quick action reorder");
              if (fromIndex === toIndex) return buttons;
              return arrayMove(buttons, fromIndex, toIndex);
            }),
          reset: () => set(defaultProfileState()),
        },
      };
    },
    {
      name: "hyaway-quick-actions",
      storage: createJSONStorage(() => localStorage),
      partialize: ({ actions, ...state }) => state,
    },
  ),
);

export const useQuickActionButtons = () =>
  useQuickActionsStore((state) => getActiveProfile(state).buttons);

export const useQuickActions = () =>
  useQuickActionsStore((state) => state.actions);

setupCrossTabSync(useQuickActionsStore);
