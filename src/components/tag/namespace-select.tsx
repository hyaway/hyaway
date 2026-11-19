// Copyright 2026 hyAway contributors
// SPDX-License-Identifier: Apache-2.0

import { useEffect, useState } from "react";
import {
  useGetClientOptionsQuery,
  useNamespaceColors,
} from "@/integrations/hydrus-api/queries/options";
import { getConfiguredNamespaces } from "@/lib/tag-utils";
import { cn } from "@/lib/utils";
import { isImeConfirmingEnter } from "@/lib/keyboard-utils";
import {
  Command,
  CommandItem,
  CommandList,
  CommandSeparator,
} from "@/components/ui-primitives/command";
import { Input } from "@/components/ui-primitives/input";
import type { CSSProperties } from "react";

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
  const normalizedInput = inputValue.trim().toLowerCase();
  const matchingOptions = options.filter((namespace) =>
    namespace.includes(normalizedInput),
  );
  const otherOptions = options.filter(
    (namespace) => !namespace.includes(normalizedInput),
  );
  const showCustomOption =
    normalizedInput.length > 0 &&
    !normalizedInput.includes(":") &&
    !options.includes(normalizedInput);
  const showDropdown =
    open &&
    (options.length > 0 ||
      showCustomOption ||
      normalizedInput.includes(":") ||
      namespaces.isError);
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
    if (!open) setInputValue(value);
  }, [open, value]);

  const selectNamespace = (namespace: string) => {
    setInputValue(namespace);
    onChange(namespace);
    setOpen(false);
  };
  const submitInput = () => {
    if (!normalizedInput || !normalizedInput.includes(":")) {
      selectNamespace(normalizedInput);
    } else {
      setInputValue(value);
      setOpen(false);
    }
  };

  return (
    <div className={cn("relative min-w-40", className)}>
      <Input
        className={cn(
          "h-9 w-full",
          selectedStyle &&
            "border-(--badge-overlay)/30 bg-[color-mix(in_srgb,var(--badge-overlay)_20%,transparent)] text-(--badge-overlay) placeholder:text-(--badge-overlay)/60 hover:bg-[color-mix(in_srgb,var(--badge-overlay)_25%,transparent)]",
        )}
        style={selectedStyle}
        aria-label={ariaLabel}
        value={inputValue}
        disabled={disabled}
        placeholder="Choose a namespace"
        autoComplete="off"
        autoCapitalize="none"
        autoCorrect="off"
        spellCheck={false}
        onChange={(event) => {
          setInputValue(event.target.value);
          setOpen(true);
        }}
        onPointerDown={() => setOpen(true)}
        onFocus={() => setOpen(true)}
        onBlur={submitInput}
        onKeyDown={(event) => {
          if (isImeConfirmingEnter(event.nativeEvent)) return;
          if (event.key === "Enter") {
            event.preventDefault();
            submitInput();
          }
        }}
      />
      {showDropdown && (
        <div
          className="bg-popover border-border ring-foreground/5 absolute top-full left-0 z-50 mt-2 w-full max-w-[calc(100dvw-1rem)] min-w-0 overflow-hidden rounded-lg border shadow-md ring-1"
          onPointerDown={(event) => event.preventDefault()}
        >
          <Command shouldFilter={false}>
            <CommandList className="max-h-48">
              {showCustomOption && (
                <CommandItem
                  value={`custom ${normalizedInput}`}
                  onSelect={() => selectNamespace(normalizedInput)}
                >
                  <span className="text-muted-foreground">Use</span>
                  <span style={{ color: colorForNamespace(normalizedInput) }}>
                    {normalizedInput}
                  </span>
                </CommandItem>
              )}
              {matchingOptions.map((namespace) => (
                <CommandItem
                  key={namespace}
                  value={namespace}
                  data-checked={value === namespace || undefined}
                  onSelect={() => selectNamespace(namespace)}
                >
                  <span style={{ color: colorForNamespace(namespace) }}>
                    {namespace}
                  </span>
                </CommandItem>
              ))}
              {normalizedInput &&
                matchingOptions.length > 0 &&
                otherOptions.length > 0 && <CommandSeparator />}
              {normalizedInput &&
                otherOptions.map((namespace) => (
                  <CommandItem
                    key={namespace}
                    value={namespace}
                    data-checked={value === namespace || undefined}
                    onSelect={() => selectNamespace(namespace)}
                  >
                    <span style={{ color: colorForNamespace(namespace) }}>
                      {namespace}
                    </span>
                  </CommandItem>
                ))}
              {normalizedInput.includes(":") && (
                <div className="text-muted-foreground px-2 py-1.5 text-sm">
                  Enter the namespace without a colon.
                </div>
              )}
              {namespaces.isError && !showCustomOption && (
                <div className="text-muted-foreground px-2 py-1.5 text-sm">
                  Could not load namespaces. Enter a custom namespace.
                </div>
              )}
            </CommandList>
          </Command>
        </div>
      )}
    </div>
  );
}
