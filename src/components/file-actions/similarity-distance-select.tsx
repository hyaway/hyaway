// Copyright 2026 hyAway contributors
// SPDX-License-Identifier: Apache-2.0

import { useEffect, useState } from "react";
import { Combobox } from "@base-ui/react/combobox";
import {
  InputGroup,
  InputGroupAddon,
  InputGroupInput,
} from "@/components/ui-primitives/input-group";
import { cn } from "@/lib/utils";
import { isImeConfirmingEnter } from "@/lib/keyboard-utils";

const DISTANCES = [
  { value: "0", label: "Exact match (0)" },
  { value: "2", label: "Very similar (2)" },
  { value: "4", label: "Similar (4)" },
  { value: "8", label: "Speculative (8)" },
];

export function SimilarityDistanceSelect({
  value,
  onChange,
  disabled,
  className,
}: {
  value: string;
  onChange: (value: string) => void;
  disabled?: boolean;
  className?: string;
}) {
  const [inputValue, setInputValue] = useState(value);
  const [open, setOpen] = useState(false);
  useEffect(() => setInputValue(value), [value]);
  const invalid = inputValue !== "" && !/^\d+$/.test(inputValue);
  const preset = DISTANCES.find((option) => option.value === inputValue);
  const commit = () => {
    if (!invalid && inputValue !== value) onChange(inputValue);
  };

  return (
    <div className={cn("min-w-40", className)}>
      <Combobox.Root
        items={DISTANCES}
        filter={null}
        open={open}
        onOpenChange={setOpen}
        inputValue={inputValue}
        onInputValueChange={setInputValue}
        value={value}
        onValueChange={(next) => {
          if (next !== null) onChange(next);
        }}
        disabled={disabled}
      >
        <Combobox.InputGroup render={<InputGroup />}>
          <Combobox.Input
            render={<InputGroupInput />}
            aria-label="Search distance"
            aria-invalid={invalid || undefined}
            inputMode="numeric"
            placeholder="Distance"
            onFocus={() => setOpen(true)}
            onBlur={commit}
            onKeyDown={(event) => {
              if (isImeConfirmingEnter(event.nativeEvent)) {
                event.preventBaseUIHandler();
                return;
              }
              if (event.key === "Enter") commit();
            }}
          />
          {inputValue !== "" && !invalid && (
            <InputGroupAddon align="inline-end" className="shrink-0">
              {preset ? preset.label.replace(/ \(\d+\)$/, "") : "Custom"}
            </InputGroupAddon>
          )}
        </Combobox.InputGroup>
        <Combobox.Portal>
          <Combobox.Positioner sideOffset={8} align="start" className="z-50">
            <Combobox.Popup className="bg-popover text-popover-foreground ring-foreground/5 w-(--anchor-width) overflow-hidden rounded-lg border p-1 shadow-md ring-1">
              <Combobox.List>
                {DISTANCES.map((option) => (
                  <Combobox.Item
                    key={option.value}
                    value={option.value}
                    className="data-highlighted:bg-accent data-highlighted:text-accent-foreground cursor-default rounded-md px-2 py-1.5 text-sm outline-none"
                  >
                    {option.label}
                  </Combobox.Item>
                ))}
              </Combobox.List>
            </Combobox.Popup>
          </Combobox.Positioner>
        </Combobox.Portal>
      </Combobox.Root>
      {invalid && (
        <p role="alert" className="text-destructive mt-1 text-xs">
          Enter a non-negative whole number.
        </p>
      )}
    </div>
  );
}
