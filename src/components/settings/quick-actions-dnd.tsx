// Copyright 2026 hyAway contributors
// SPDX-License-Identifier: Apache-2.0

import { DragDropProvider } from "@dnd-kit/react";
import { isSortable, useSortable } from "@dnd-kit/react/sortable";
import { pointerDistance } from "@dnd-kit/collision";
import type { ReactNode } from "react";
import type { QuickActionButton } from "@/lib/quick-actions";

export interface QuickActionsDndItemProps {
  button: QuickActionButton;
  index: number;
  ref?: (element: HTMLLIElement | null) => void;
  handleRef?: (element: HTMLButtonElement | null) => void;
  isDragging?: boolean;
  dndDisabled?: boolean;
}

function SortableQuickActionItem({
  button,
  index,
  renderItem,
}: {
  button: QuickActionButton;
  index: number;
  renderItem: (props: QuickActionsDndItemProps) => ReactNode;
}) {
  const { ref, handleRef, isDragSource } = useSortable({
    id: button.id,
    index,
    collisionDetector: pointerDistance,
  });

  return renderItem({
    button,
    index,
    ref,
    handleRef,
    isDragging: isDragSource,
    dndDisabled: false,
  });
}

export function QuickActionsDndList({
  buttons,
  onMove,
  renderItem,
}: {
  buttons: ReadonlyArray<QuickActionButton>;
  onMove: (id: string, toIndex: number) => void;
  renderItem: (props: QuickActionsDndItemProps) => ReactNode;
}) {
  return (
    <DragDropProvider
      onDragEnd={(event) => {
        if (event.canceled) return;
        const { source } = event.operation;
        if (isSortable(source) && source.initialIndex !== source.index)
          onMove(String(source.id), source.index);
      }}
    >
      <ol aria-label="Quick actions" className="flex flex-col gap-3">
        {buttons.map((button, index) => (
          <SortableQuickActionItem
            key={button.id}
            button={button}
            index={index}
            renderItem={renderItem}
          />
        ))}
      </ol>
    </DragDropProvider>
  );
}
