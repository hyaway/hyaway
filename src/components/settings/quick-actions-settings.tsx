// Copyright 2026 hyAway contributors
// SPDX-License-Identifier: Apache-2.0

import { useEffect, useState } from "react";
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
import type { ComponentProps, ComponentType, ReactElement } from "react";
import type { QuickAction, QuickActionButton } from "@/lib/quick-actions";
import type {
  QuickActionsDndItemProps,
  QuickActionsDndList as QuickActionsDndListComponent,
} from "./quick-actions-dnd";

type DndListType = ComponentType<
  ComponentProps<typeof QuickActionsDndListComponent>
>;

let cachedDndList: DndListType | null = null;
let dndListPromise: Promise<DndListType> | null = null;

function loadQuickActionsDndList(): Promise<DndListType> {
  dndListPromise ??= import("./quick-actions-dnd").then((module) => {
    cachedDndList = module.QuickActionsDndList;
    return module.QuickActionsDndList;
  });
  return dndListPromise;
}

export const QUICK_ACTIONS_SETTINGS_TITLE = "Quick actions";

function QuickActionConfiguration({
  action,
  onChange,
}: {
  action: QuickAction;
  onChange: (action: QuickAction) => void;
}) {
  let editor: ReactElement;
  switch (action.type) {
    case "rating":
    case "ratingMenu":
      editor = <FileRatingActionEditor action={action} onChange={onChange} />;
      break;
    case "tag":
      editor = <FileTagActionEditor action={action} onChange={onChange} />;
      break;
    case "tagSearch":
      editor = (
        <FileTagSearchActionEditor action={action} onChange={onChange} />
      );
      break;
    case "similarSearch":
      editor = (
        <FileSimilarSearchActionEditor action={action} onChange={onChange} />
      );
      break;
    default:
      return null;
  }

  return (
    <div className="col-span-3 min-w-0 [&>div]:border-0 [&>div]:bg-transparent [&>div]:p-0">
      {editor}
    </div>
  );
}

function QuickActionRow({
  button,
  index,
  idPrefix,
  itemRef,
  handleRef,
  isDragging = false,
  dndDisabled = false,
}: {
  button: QuickActionButton;
  index: number;
  idPrefix: string;
  itemRef?: QuickActionsDndItemProps["ref"];
  handleRef?: QuickActionsDndItemProps["handleRef"];
  isDragging?: boolean;
  dndDisabled?: boolean;
}) {
  const { setButtonAction, removeButton } = useQuickActions();
  const id = `${idPrefix}quick-action-${button.id}`;
  const setAction = (action: QuickAction) => setButtonAction(button.id, action);

  return (
    <li
      ref={itemRef}
      data-dragging={isDragging || undefined}
      className="border-border/60 bg-card has-focus-visible:outline-focus-ring relative grid min-w-0 grid-cols-[auto_minmax(0,1fr)_auto] items-center gap-x-1 gap-y-3 rounded-xl border px-3 py-4 has-focus-visible:outline-2 has-focus-visible:outline-offset-2 data-[dragging]:cursor-grabbing data-[dragging]:shadow-lg data-[dragging]:**:cursor-grabbing"
    >
      <Button
        ref={handleRef}
        variant="ghost"
        size="icon-xs"
        disabled={dndDisabled}
        className="text-muted-foreground cursor-grab select-none active:cursor-grabbing disabled:cursor-default"
        aria-label={`Reorder quick action ${index + 1}: ${QUICK_ACTION_DEFINITIONS[button.action.type].label}`}
      >
        <IconGripVertical className="size-5" />
      </Button>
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
              setAction(action);
          }}
        />
      </div>
      <QuickActionConfiguration action={button.action} onChange={setAction} />
    </li>
  );
}

export function QuickActionsSettings({ idPrefix = "" }: { idPrefix?: string }) {
  const buttons = useQuickActionButtons();
  const { addButton, moveButton } = useQuickActions();
  const [DndList, setDndList] = useState<DndListType | null>(
    () => cachedDndList,
  );

  useEffect(() => {
    if (buttons.length === 0 || DndList) return;
    let cancelled = false;
    void loadQuickActionsDndList().then((Component) => {
      if (!cancelled) setDndList(() => Component);
    });
    return () => {
      cancelled = true;
    };
  }, [buttons.length, DndList]);

  return (
    <div className="flex flex-col gap-4">
      {buttons.length > 0 &&
        (DndList ? (
          <DndList
            buttons={buttons}
            onMove={moveButton}
            renderItem={({ button, index, ref, handleRef, isDragging }) => (
              <QuickActionRow
                key={button.id}
                button={button}
                index={index}
                idPrefix={idPrefix}
                itemRef={ref}
                handleRef={handleRef}
                isDragging={isDragging}
              />
            )}
          />
        ) : (
          <ol aria-label="Quick actions" className="flex flex-col gap-3">
            {buttons.map((button, index) => (
              <QuickActionRow
                key={button.id}
                button={button}
                index={index}
                idPrefix={idPrefix}
                dndDisabled
              />
            ))}
          </ol>
        ))}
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
