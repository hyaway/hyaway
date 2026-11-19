// Copyright 2026 hyAway contributors
// SPDX-License-Identifier: Apache-2.0

import { IconBolt, IconX } from "@tabler/icons-react";
import { FileActionPicker } from "./file-action-picker";
import {
  FileRatingActionEditor,
  FileSimilarSearchActionEditor,
  FileTagActionEditor,
  FileTagSearchActionEditor,
} from "./file-action-configuration-editor";
import { Button } from "@/components/ui-primitives/button";
import { Label } from "@/components/ui-primitives/label";
import {
  useQuickActionButtons,
  useQuickActions,
} from "@/stores/quick-actions-store";

export const QUICK_ACTIONS_SETTINGS_TITLE = "Quick actions";

export function QuickActionsSettings({ idPrefix = "" }: { idPrefix?: string }) {
  const buttons = useQuickActionButtons();
  const { addButton, setButtonAction, removeButton } = useQuickActions();

  return (
    <div className="flex flex-col gap-4">
      {buttons.length > 0 && (
        <ol
          aria-label="Quick actions"
          className="divide-border/60 border-border/60 flex flex-col divide-y border-b pb-4"
        >
          {buttons.map((button, index) => {
            const id = `${idPrefix}quick-action-${button.id}`;
            return (
              <li
                key={button.id}
                className="grid min-w-0 grid-cols-[minmax(0,1fr)_auto] items-center gap-x-2 gap-y-3 py-4 first:pt-0 last:pb-0"
              >
                <Label htmlFor={id} className="col-span-2">
                  Quick action {index + 1}
                </Label>
                <div className="min-w-0">
                  <FileActionPicker
                    id={id}
                    label={`Quick action ${index + 1}`}
                    action={button.action}
                    mode="quick"
                    onChange={(action) => {
                      if (
                        action.type !== "none" &&
                        action.type !== "contextMenu" &&
                        action.type !== "quickActions"
                      )
                        setButtonAction(button.id, action);
                    }}
                  />
                </div>
                <Button
                  variant="ghost"
                  size="icon-sm"
                  aria-label={`Remove quick action ${index + 1}`}
                  onClick={() => removeButton(button.id)}
                >
                  <IconX />
                </Button>
                {(button.action.type === "rating" ||
                  button.action.type === "ratingMenu" ||
                  button.action.type === "tag" ||
                  button.action.type === "tagSearch" ||
                  button.action.type === "similarSearch") && (
                  <div className="col-span-2 min-w-0">
                    {button.action.type === "rating" ||
                    button.action.type === "ratingMenu" ? (
                      <FileRatingActionEditor
                        action={button.action}
                        onChange={(action) =>
                          setButtonAction(button.id, action)
                        }
                      />
                    ) : button.action.type === "tag" ? (
                      <FileTagActionEditor
                        action={button.action}
                        onChange={(action) =>
                          setButtonAction(button.id, action)
                        }
                      />
                    ) : button.action.type === "tagSearch" ? (
                      <FileTagSearchActionEditor
                        action={button.action}
                        onChange={(action) =>
                          setButtonAction(button.id, action)
                        }
                      />
                    ) : (
                      <FileSimilarSearchActionEditor
                        action={button.action}
                        onChange={(action) =>
                          setButtonAction(button.id, action)
                        }
                      />
                    )}
                  </div>
                )}
              </li>
            );
          })}
        </ol>
      )}
      <div className="pr-11">
        <FileActionPicker
          id={`${idPrefix}quick-action-add`}
          label="Add quick action"
          placeholder={
            <>
              <IconBolt />
              Add quick action
            </>
          }
          action={null}
          mode="quick"
          onChange={(action) => {
            if (
              action.type !== "none" &&
              action.type !== "contextMenu" &&
              action.type !== "quickActions"
            )
              addButton(action);
          }}
        />
      </div>
    </div>
  );
}
