// Copyright 2026 hyAway contributors
// SPDX-License-Identifier: Apache-2.0

import { useMemo, useState } from "react";
import {
  IconArrowLeft,
  IconChevronDown,
  IconChevronRight,
  IconPlus,
} from "@tabler/icons-react";
import { defaultFilter } from "cmdk";
import { Button, buttonVariants } from "@/components/ui-primitives/button";
import {
  Command,
  CommandEmpty,
  CommandGroup,
  CommandInput,
  CommandItem,
  CommandList,
} from "@/components/ui-primitives/command";
import {
  Popover,
  PopoverContent,
  PopoverTrigger,
} from "@/components/ui-primitives/popover";
import { useTagColor } from "@/integrations/hydrus-api/queries/options";
import { cn } from "@/lib/utils";
import {
  FIELD_SEARCH_KEYWORDS,
  buildSystemFieldOptions,
  fieldGroups,
  getFieldHydrusLabel,
} from "../-lib/query-builder-fields";
import type {
  SystemFieldOption,
  SystemFieldOptionGroup,
} from "../-lib/query-builder-fields";
import type { Field, OptionGroup } from "react-querybuilder";
import type { CSSProperties, MouseEventHandler } from "react";

export const QUERY_BUILDER_DROPDOWN_HEIGHT_STYLE = {
  "--qb-dropdown-max-height": "min(60dvh, var(--available-height))",
  "--qb-dropdown-list-max-height": "calc(var(--qb-dropdown-max-height) - 3rem)",
} as CSSProperties;
export const QUERY_BUILDER_DROPDOWN_CONTENT_CLASSNAME = cn(
  "max-h-(--qb-dropdown-max-height) overflow-hidden p-0",
);
const QUERY_BUILDER_DROPDOWN_COMMAND_CLASSNAME = cn(
  "max-h-(--qb-dropdown-max-height)",
);
const QUERY_BUILDER_DROPDOWN_LIST_CLASSNAME = cn(
  "max-h-(--qb-dropdown-list-max-height) min-h-0 flex-1",
);

/**
 * Shared drill-down Command content used by both QBSelect and
 * SystemFieldCombobox. Renders grouped options with category drill-down,
 * fuzzy search, and namespace-colored labels.
 */
export function DrillDownCommandContent({
  groups,
  flatOptions,
  selectedValue,
  searchPlaceholder,
  onSelect,
}: {
  groups: Array<SystemFieldOptionGroup> | null;
  flatOptions: Array<SystemFieldOption> | null;
  selectedValue?: string;
  searchPlaceholder?: string;
  onSelect: (name: string) => void;
}) {
  const [activePage, setActivePage] = useState<string | null>(null);
  const [search, setSearch] = useState("");

  const optionLabel = (option: SystemFieldOption) =>
    option.name.startsWith("system:")
      ? option.label
      : getFieldHydrusLabel(option.name);

  const isSearching = search.length > 0;

  return (
    <Command
      className={QUERY_BUILDER_DROPDOWN_COMMAND_CLASSNAME}
      shouldFilter={isSearching}
      filter={(itemValue, searchTerm, keywords) => {
        if (searchTerm.length < 3) {
          const haystack = [itemValue, ...(keywords ?? [])]
            .join(" ")
            .toLowerCase();
          return haystack.includes(searchTerm.toLowerCase()) ? 1 : 0;
        }
        const score = defaultFilter(itemValue, searchTerm, keywords);
        return score > 0.05 ? score : 0;
      }}
    >
      <CommandInput
        placeholder={searchPlaceholder ?? "Search…"}
        value={search}
        onValueChange={setSearch}
      />
      <CommandList className={QUERY_BUILDER_DROPDOWN_LIST_CLASSNAME}>
        <CommandEmpty>No results.</CommandEmpty>
        {groups ? (
          isSearching ? (
            groups.map((og) => (
              <CommandGroup key={og.label} heading={og.label}>
                {og.options.map((opt) => (
                  <CommandItem
                    key={opt.name}
                    value={opt.name}
                    keywords={[
                      optionLabel(opt),
                      ...(og.inline ? [] : [og.label]),
                      getFieldHydrusLabel(opt.name),
                      ...(FIELD_SEARCH_KEYWORDS[opt.name] ?? []),
                    ]}
                    data-checked={selectedValue === opt.name || undefined}
                    onSelect={() => onSelect(opt.name)}
                  >
                    <NamespaceColoredLabel label={optionLabel(opt)} />
                  </CommandItem>
                ))}
              </CommandGroup>
            ))
          ) : activePage === null ? (
            <CommandGroup>
              {groups
                .toSorted(
                  (a, b) =>
                    (a.inline || a.options.length === 1 ? 0 : 1) -
                    (b.inline || b.options.length === 1 ? 0 : 1),
                )
                .flatMap((og) =>
                  og.inline || og.options.length === 1 ? (
                    og.options.map((opt) => (
                      <CommandItem
                        key={opt.name}
                        value={opt.name}
                        keywords={[optionLabel(opt), og.label]}
                        data-checked={selectedValue === opt.name || undefined}
                        onSelect={() => onSelect(opt.name)}
                      >
                        <NamespaceColoredLabel label={optionLabel(opt)} />
                      </CommandItem>
                    ))
                  ) : (
                    <CommandItem
                      key={og.label}
                      value={og.label}
                      data-checked={
                        og.options.some((o) => o.name === selectedValue) ||
                        undefined
                      }
                      onSelect={() => setActivePage(og.label)}
                    >
                      <NamespaceColoredLabel
                        label={og.label}
                        className="flex-1"
                      />
                      <span className="text-muted-foreground text-xs">
                        {og.options.length}
                      </span>
                      <IconChevronRight className="text-muted-foreground size-3.5" />
                    </CommandItem>
                  ),
                )}
            </CommandGroup>
          ) : (
            <>
              <CommandGroup>
                <CommandItem
                  value="__back"
                  onSelect={() => setActivePage(null)}
                >
                  <IconArrowLeft className="text-muted-foreground size-3.5" />
                  <span className="text-muted-foreground">{activePage}</span>
                </CommandItem>
              </CommandGroup>
              <CommandGroup>
                {groups
                  .find((og) => og.label === activePage)
                  ?.options.map((opt) => (
                    <CommandItem
                      key={opt.name}
                      value={opt.name}
                      keywords={[
                        optionLabel(opt),
                        ...(FIELD_SEARCH_KEYWORDS[opt.name] ?? []),
                      ]}
                      data-checked={selectedValue === opt.name || undefined}
                      onSelect={() => onSelect(opt.name)}
                    >
                      <NamespaceColoredLabel label={optionLabel(opt)} />
                    </CommandItem>
                  ))}
              </CommandGroup>
            </>
          )
        ) : flatOptions ? (
          <CommandGroup>
            {flatOptions.map((opt) => (
              <CommandItem
                key={opt.name}
                value={opt.name}
                keywords={[opt.label]}
                data-checked={selectedValue === opt.name || undefined}
                onSelect={() => onSelect(opt.name)}
              >
                {opt.label}
              </CommandItem>
            ))}
          </CommandGroup>
        ) : null}
      </CommandList>
    </Command>
  );
}

function NamespaceColoredLabel({
  label,
  className,
}: {
  label: string;
  className?: string;
}) {
  const color = useTagColor(label);

  return (
    <span className={className} style={{ color }}>
      {label}
    </span>
  );
}

export function AddOrGroupButton({
  className,
  title,
  onClick,
  onPreload,
  disabled,
  ariaLabel = "Add OR group",
}: {
  className?: string;
  title?: string;
  onClick?: MouseEventHandler<HTMLButtonElement>;
  onPreload?: () => void;
  disabled?: boolean;
  ariaLabel?: string;
}) {
  return (
    <Button
      variant="outline"
      size="sm"
      className={cn("w-auto shrink-0 px-2.5", className)}
      title={title}
      onClick={onClick}
      onMouseEnter={onPreload}
      onFocus={onPreload}
      disabled={disabled}
      type="button"
      aria-label={ariaLabel}
    >
      <IconPlus data-icon="inline-start" className="size-5" />
      <span data-label="add" className="hidden @sm:inline">
        Add
      </span>
      <span>OR</span>
      <span data-label="group" className="hidden @xs:inline">
        group
      </span>
    </Button>
  );
}

export function SystemFieldCombobox({
  className,
  disabled,
  onSelect,
  ariaLabel = "Add system predicate",
  fieldGroups: activeFieldGroups = fieldGroups,
}: {
  className?: string;
  disabled?: boolean;
  onSelect: (fieldName: string) => void;
  ariaLabel?: string;
  fieldGroups?: Array<OptionGroup<Field>>;
}) {
  const [open, setOpen] = useState(false);
  const systemFieldOptions = useMemo(
    () => buildSystemFieldOptions(activeFieldGroups),
    [activeFieldGroups],
  );

  const handleSelect = (name: string) => {
    onSelect(name);
    setOpen(false);
  };

  return (
    <Popover open={open} onOpenChange={setOpen}>
      <PopoverTrigger
        disabled={disabled}
        aria-label={ariaLabel}
        className={cn(
          buttonVariants({ variant: "outline", size: "sm" }),
          "w-auto shrink-0 cursor-pointer px-2.5",
          className,
        )}
      >
        <IconPlus data-icon="inline-start" className="size-5" />
        <span data-label="add" className="hidden @sm:inline">
          Add
        </span>
        <span>system</span>
        <IconChevronDown data-icon="inline-end" className="size-4" />
      </PopoverTrigger>
      <PopoverContent
        className={cn(
          "w-80 max-w-[calc(100dvw-1rem)]",
          QUERY_BUILDER_DROPDOWN_CONTENT_CLASSNAME,
        )}
        style={QUERY_BUILDER_DROPDOWN_HEIGHT_STYLE}
        align="start"
        positionMethod="fixed"
      >
        <DrillDownCommandContent
          groups={systemFieldOptions}
          flatOptions={null}
          searchPlaceholder="Search system fields…"
          onSelect={handleSelect}
        />
      </PopoverContent>
    </Popover>
  );
}
