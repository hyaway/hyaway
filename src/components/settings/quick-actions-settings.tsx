// Copyright 2026 hyAway contributors
// SPDX-License-Identifier: Apache-2.0

import { DragDropProvider } from "@dnd-kit/react";
import { isSortable, useSortable } from "@dnd-kit/react/sortable";
import { IconBolt, IconGripVertical, IconX } from "@tabler/icons-react";
import { QUICK_ACTION_DEFINITIONS } from "@/lib/quick-actions";
import { Button } from "@/components/ui-primitives/button";
import { Label } from "@/components/ui-primitives/label";
import {
  useQuickActionButtons,
  useQuickActions,
} from "@/stores/quick-actions-store";
import {
  FileRatingActionEditor,
  FileSimilarSearchActionEditor,
  FileTagActionEditor,
  FileTagSearchActionEditor,
} from "./file-action-configuration-editor";
import { FileActionPicker } from "./file-action-picker";
import type { ReactNode } from "react";

export const QUICK_ACTIONS_SETTINGS_TITLE = "Quick actions";

function SortableQuickAction({
  id,
  index,
  label,
  children,
}: {
  id: string;
  index: number;
  label: string;
  children: ReactNode;
}) {
  const { ref, handleRef, isDragSource } = useSortable({ id, index });

  return (
    <li
      ref={ref}
      data-dragging={isDragSource || undefined}
      className="border-border/60 bg-card has-focus-visible:outline-ring relative grid min-w-0 grid-cols-[auto_minmax(0,1fr)_auto] items-center gap-x-1 gap-y-3 rounded-xl border px-3 py-4 has-focus-visible:outline-2 has-focus-visible:outline-offset-2 data-[dragging]:cursor-grabbing data-[dragging]:shadow-lg data-[dragging]:**:cursor-grabbing"
    >
      <Button
        ref={handleRef}
        variant="ghost"
        size="icon-xs"
        className="text-muted-foreground cursor-grab touch-none select-none active:cursor-grabbing"
        aria-label={`Reorder quick action ${index + 1}: ${label}`}
      >
        <IconGripVertical className="size-5" />
      </Button>
      {children}
    </li>
  );
}

export function QuickActionsSettings({ idPrefix = "" }: { idPrefix?: string }) {
  const buttons = useQuickActionButtons();
  const { addButton, setButtonAction, removeButton, moveButton } =
    useQuickActions();

  return (
    <div className="flex flex-col gap-4">
      {buttons.length > 0 && (
        <DragDropProvider
          onDragEnd={(event) => {
            if (event.canceled) return;
            const { source } = event.operation;
            if (isSortable(source) && source.initialIndex !== source.index)
              moveButton(String(source.id), source.index);
          }}
        >
          <ol aria-label="Quick actions" className="flex flex-col gap-3">
            {buttons.map((button, index) => {
              const id = `${idPrefix}quick-action-${button.id}`;
              return (
                <SortableQuickAction
                  key={button.id}
                  id={button.id}
                  index={index}
                  label={QUICK_ACTION_DEFINITIONS[button.action.type].label}
                >
                  <Label htmlFor={id} className="min-w-0">
                    Quick action {index + 1}
                  </Label>
                  <Button
                    variant="ghost"
                    size="icon-sm"
                    aria-label={`Remove quick action ${index + 1}`}
                    onClick={() => removeButton(button.id)}
                  >
                    <IconX className="size-5" />
                  </Button>
                  <div className="col-span-3 min-w-0">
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
                  {(button.action.type === "rating" ||
                    button.action.type === "ratingMenu" ||
                    button.action.type === "tag" ||
                    button.action.type === "tagSearch" ||
                    button.action.type === "similarSearch") && (
                    <div className="col-span-3 min-w-0 [&>div]:border-0 [&>div]:bg-transparent [&>div]:p-0">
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
                </SortableQuickAction>
              );
            })}
          </ol>
        </DragDropProvider>
      )}
      <div>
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
