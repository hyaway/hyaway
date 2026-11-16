// Copyright 2026 hyAway contributors
// SPDX-License-Identifier: Apache-2.0

import { IconPlus, IconX } from "@tabler/icons-react";
import { FileActionPicker } from "./file-action-picker";
import { SwitchField } from "./setting-fields";
import {
  FileRatingActionEditor,
  FileTagActionEditor,
} from "./file-action-configuration-editor";
import { Button } from "@/components/ui-primitives/button";
import { Label } from "@/components/ui-primitives/label";
import {
  useQuickActionButtons,
  useQuickActions,
} from "@/stores/quick-actions-store";
import {
  useGalleryCombineQuickActions,
  useGallerySettingsActions,
} from "@/stores/gallery-settings-store";

export const QUICK_ACTIONS_SETTINGS_TITLE = "Quick actions";

export function QuickActionsSettings({ idPrefix = "" }: { idPrefix?: string }) {
  const buttons = useQuickActionButtons();
  const { addButton, setButtonAction, removeButton } = useQuickActions();
  const combineQuickActions = useGalleryCombineQuickActions();
  const { setCombineQuickActions } = useGallerySettingsActions();

  return (
    <div className="flex flex-col gap-3">
      <SwitchField
        id={`${idPrefix}combine-quick-actions-switch`}
        label="Combine quick actions"
        description="Group all quick actions into one button"
        checked={combineQuickActions}
        onCheckedChange={setCombineQuickActions}
      />
      {buttons.map((button, index) => {
        const id = `${idPrefix}quick-action-${button.id}`;
        return (
          <div key={button.id} className="flex items-end gap-2">
            <div className="flex min-w-0 flex-1 flex-col gap-3">
              <Label htmlFor={id}>Quick action {index + 1}</Label>
              <FileActionPicker
                id={id}
                label={`Quick action ${index + 1}`}
                action={button.action}
                quickOnly
                onChange={(action) => {
                  if (action.type !== "none" && action.type !== "contextMenu")
                    setButtonAction(button.id, action);
                }}
              />
              {button.action.type === "rating" ? (
                <FileRatingActionEditor
                  action={button.action}
                  onChange={(action) => setButtonAction(button.id, action)}
                />
              ) : button.action.type === "tag" ? (
                <FileTagActionEditor
                  action={button.action}
                  onChange={(action) => setButtonAction(button.id, action)}
                />
              ) : null}
            </div>
            <Button
              variant="ghost"
              size="icon-sm"
              aria-label={`Remove quick action ${index + 1}`}
              onClick={() => removeButton(button.id)}
            >
              <IconX />
            </Button>
          </div>
        );
      })}
      <div>
        <Button
          variant="outline"
          size="sm"
          onClick={() => addButton({ type: "archive" })}
        >
          <IconPlus />
          Add quick action
        </Button>
      </div>
    </div>
  );
}
