// Copyright 2026 hyAway contributors
// SPDX-License-Identifier: Apache-2.0

import { Fragment, useEffect, useId, useRef, useState } from "react";
import { Autocomplete } from "@base-ui/react/autocomplete";
import { IconCheck, IconChevronDown } from "@tabler/icons-react";
import {
  useGetClientOptionsQuery,
  useNamespaceColors,
} from "@/integrations/hydrus-api/queries/options";
import { getConfiguredNamespaces, parseTag } from "@/lib/tag-utils";
import { cn } from "@/lib/utils";
import { isImeConfirmingEnter } from "@/lib/keyboard-utils";
import { Button } from "@/components/ui-primitives/button";
import { Input } from "@/components/ui-primitives/input";
import type { CSSProperties } from "react";

function normalizeNamespace(input: string) {
  const normalized = input.trim().toLowerCase();
  return normalized.includes(":")
    ? parseTag(normalized).namespace.trim()
    : normalized;
}

export function NamespaceSelect({
  value,
  onChange,
  ariaLabel = "Namespace",
  includeUnnamespaced = false,
  includeAnyNamespace = false,
  disabled,
  className,
}: {
  value: string;
  onChange: (namespace: string) => void;
  ariaLabel?: string;
  includeUnnamespaced?: boolean;
  includeAnyNamespace?: boolean;
  disabled?: boolean;
  className?: string;
}) {
  const [open, setOpen] = useState(false);
  const [inputValue, setInputValue] = useState(value);
  const inputRef = useRef<HTMLInputElement>(null);
  const triggerRef = useRef<HTMLButtonElement>(null);
  const lastCommittedValueRef = useRef(value);
  const closeDetailsRef =
    useRef<Autocomplete.Root.OpenChangeEventDetails | null>(null);
  const statusId = useId();
  const colors = useNamespaceColors();
  const namespaces = useGetClientOptionsQuery((response) =>
    getConfiguredNamespaces(
      response.old_options?.namespace_colours ?? {},
      response.options?.default_namespace_sorts ?? [],
    ),
  );
  const options = [
    ...new Set([
      ...(namespaces.data ?? []),
      ...(includeUnnamespaced ? ["unnamespaced"] : []),
      ...(includeAnyNamespace ? ["any namespace"] : []),
    ]),
  ];
  const normalizedInput = normalizeNamespace(inputValue);
  const matchingOptions = options.filter((namespace) =>
    namespace.includes(normalizedInput),
  );
  const otherOptions = options.filter(
    (namespace) => !namespace.includes(normalizedInput),
  );
  const showCustomOption =
    normalizedInput.length > 0 && !options.includes(normalizedInput);
  const showDropdown = open && (options.length > 0 || showCustomOption);
  const suggestions = [
    ...(showCustomOption ? [normalizedInput] : []),
    ...matchingOptions,
    ...(normalizedInput ? otherOptions : []),
  ];
  const separatorIndex = (showCustomOption ? 1 : 0) + matchingOptions.length;
  const colorForNamespace = (namespace: string) =>
    (includeAnyNamespace && namespace === "any namespace"
      ? undefined
      : includeUnnamespaced && namespace === "unnamespaced"
        ? colors[""]
        : colors[namespace]) ||
    colors.null ||
    "var(--foreground)";
  const selectedStyle: CSSProperties | undefined = normalizedInput
    ? { "--badge-overlay": colorForNamespace(normalizedInput) }
    : undefined;

  useEffect(() => {
    lastCommittedValueRef.current = value;
    setInputValue(value);
  }, [value]);

  const commitNamespace = (namespace: string) => {
    const normalizedNamespace = normalizeNamespace(namespace);
    setInputValue(normalizedNamespace);
    if (normalizedNamespace !== lastCommittedValueRef.current) {
      lastCommittedValueRef.current = normalizedNamespace;
      onChange(normalizedNamespace);
    }
  };
  const submitInput = () => {
    commitNamespace(inputValue);
    setOpen(false);
  };

  return (
    <div className={cn("min-w-40", className)}>
      <Autocomplete.Root
        items={suggestions}
        filter={null}
        value={inputValue}
        onValueChange={(nextValue, details) => {
          if (details.reason === "item-press") {
            commitNamespace(nextValue);
          } else {
            setInputValue(nextValue);
            if (details.reason === "input-change") setOpen(true);
          }
        }}
        open={showDropdown}
        onOpenChange={(nextOpen, details) => {
          closeDetailsRef.current = nextOpen ? null : details;
          if (!nextOpen) {
            if (
              details.reason === "focus-out" ||
              details.reason === "outside-press"
            ) {
              commitNamespace(inputValue);
            } else if (details.reason === "escape-key") {
              setInputValue(value);
            }
          }
          setOpen(nextOpen);
        }}
        disabled={disabled}
        openOnInputClick
      >
        <Autocomplete.InputGroup className="relative">
          <Autocomplete.Input
            ref={inputRef}
            render={<Input />}
            className={cn(
              "h-9 w-full pr-10",
              selectedStyle &&
                "border-(--badge-overlay)/30 bg-[color-mix(in_srgb,var(--badge-overlay)_20%,transparent)] text-(--badge-overlay) placeholder:text-(--badge-overlay)/60 hover:bg-[color-mix(in_srgb,var(--badge-overlay)_25%,transparent)]",
            )}
            style={selectedStyle}
            aria-label={ariaLabel}
            aria-describedby={namespaces.isError ? statusId : undefined}
            placeholder="Choose a namespace"
            autoComplete="off"
            autoCapitalize="none"
            autoCorrect="off"
            spellCheck={false}
            onFocus={() => setOpen(true)}
            onBlur={submitInput}
            onKeyDown={(event) => {
              if (isImeConfirmingEnter(event.nativeEvent)) {
                event.preventBaseUIHandler();
                return;
              }
              if (
                event.key === "Enter" &&
                !event.currentTarget.getAttribute("aria-activedescendant")
              ) {
                event.preventDefault();
                event.preventBaseUIHandler();
                submitInput();
              }
            }}
          />
          <Autocomplete.Trigger
            ref={triggerRef}
            render={<Button variant="ghost" size="icon-sm" />}
            className="text-muted-foreground absolute top-1/2 right-0.5 -translate-y-1/2"
            aria-label={`${ariaLabel} suggestions: ${value || "not selected"}`}
          >
            <IconChevronDown aria-hidden="true" className="size-4" />
          </Autocomplete.Trigger>
        </Autocomplete.InputGroup>
        <Autocomplete.Portal>
          <Autocomplete.Positioner
            sideOffset={8}
            align="start"
            className="z-50"
          >
            <Autocomplete.Popup
              className="bg-popover text-popover-foreground border-border ring-foreground/5 w-(--anchor-width) max-w-(--available-width) overflow-hidden rounded-lg border shadow-md ring-1"
              finalFocus={(interactionType) => {
                const details = closeDetailsRef.current;
                const touchSelection =
                  details?.reason === "item-press" &&
                  (interactionType === "touch" ||
                    ("pointerType" in details.event &&
                      details.event.pointerType === "touch"));
                return touchSelection &&
                  document.activeElement === inputRef.current
                  ? triggerRef.current
                  : false;
              }}
            >
              <Autocomplete.List className="max-h-[min(--spacing(48),var(--available-height))] overflow-y-auto overscroll-contain p-1">
                {suggestions.map((namespace, index) => (
                  <Fragment key={namespace}>
                    {index === separatorIndex &&
                      normalizedInput &&
                      matchingOptions.length > 0 &&
                      otherOptions.length > 0 && (
                        <Autocomplete.Separator className="bg-border/50 my-1 h-px" />
                      )}
                    <Autocomplete.Item
                      value={namespace}
                      index={index}
                      className="data-highlighted:bg-muted data-highlighted:text-foreground flex cursor-default items-center gap-2 rounded-lg px-3 py-2 text-sm outline-hidden select-none"
                    >
                      {showCustomOption && index === 0 && (
                        <span className="text-muted-foreground">Use</span>
                      )}
                      <span style={{ color: colorForNamespace(namespace) }}>
                        {namespace}
                      </span>
                      {value === namespace && (
                        <IconCheck
                          aria-hidden="true"
                          className="ml-auto size-4"
                        />
                      )}
                    </Autocomplete.Item>
                  </Fragment>
                ))}
              </Autocomplete.List>
            </Autocomplete.Popup>
          </Autocomplete.Positioner>
        </Autocomplete.Portal>
        <Autocomplete.Status id={statusId}>
          {namespaces.isError && (
            <p className="text-muted-foreground mt-2 text-sm">
              Could not load namespaces.
            </p>
          )}
        </Autocomplete.Status>
      </Autocomplete.Root>
    </div>
  );
}
