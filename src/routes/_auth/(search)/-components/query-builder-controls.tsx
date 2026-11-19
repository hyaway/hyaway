// Copyright 2026 hyAway contributors
// SPDX-License-Identifier: Apache-2.0

import { useCallback, useEffect, useMemo, useRef, useState } from "react";
import {
  IconArrowLeft,
  IconBackslash,
  IconChevronDown,
  IconChevronRight,
  IconMinus,
  IconPlus,
  IconPlusMinus,
  IconTrash,
} from "@tabler/icons-react";
import { defaultFilter } from "cmdk";
import { isOptionGroupArray, useValueSelector } from "react-querybuilder";
import {
  FIELD_SEARCH_KEYWORDS,
  FILE_RELATIONSHIP_TYPE_OPTIONS,
  buildSystemFieldOptions,
  buildSystemFieldSelectorGroups,
  buildSystemTagSuggestions,
  fieldGroups,
  fieldHasSystemPredicateChoices,
  getFieldHydrusLabel,
  getSelectedSystemTagForRule,
  isNoValueField,
  systemTagToRule,
} from "../-lib/query-builder-fields";
import { isRatingFieldName } from "../-lib/rating-predicate-utils";
import type {
  ActionProps,
  Field,
  OptionGroup,
  RuleGroupTypeAny,
  RuleType,
  ValueEditorProps,
  VersatileSelectorProps,
} from "react-querybuilder";
import type { CSSProperties, MouseEventHandler } from "react";
import type {
  RatingServiceInfo,
  StarShape,
} from "@/integrations/hydrus-api/models";
import type {
  SystemFieldOption,
  SystemFieldOptionGroup,
  SystemTagSuggestion,
} from "../-lib/query-builder-fields";
import type { SearchViewingContext } from "@/lib/search-rule-utils";
import {
  isLikeRatingService,
  isNumericalRatingService,
} from "@/integrations/hydrus-api/models";
import { useShapeIcons } from "@/components/ratings/use-shape-icons";
import {
  getDislikeColors,
  getIncDecPositiveColors,
  getLikeColors,
  getNumericalFilledColors,
} from "@/components/ratings/rating-colors";
import { NumericalRatingControl } from "@/components/ratings/rating-controls";
import { Button, buttonVariants } from "@/components/ui-primitives/button";
import {
  Command,
  CommandEmpty,
  CommandGroup,
  CommandInput,
  CommandItem,
  CommandList,
} from "@/components/ui-primitives/command";
import { Input } from "@/components/ui-primitives/input";
import {
  Popover,
  PopoverContent,
  PopoverTrigger,
} from "@/components/ui-primitives/popover";
import { cn } from "@/lib/utils";
import { isImeConfirmingEnter } from "@/lib/keyboard-utils";
import { getThemeAdjustedColorFromHex } from "@/lib/color-utils";
import { useActiveTheme } from "@/stores/theme-store";
import { TagAutocompleteInput } from "@/components/tag/tag-autocomplete-input";
import { useTagColor } from "@/integrations/hydrus-api/queries/options";
import { NamespaceSelect } from "@/components/tag/namespace-select";
import { SimilarityDistanceSelect } from "@/components/file-actions/similarity-distance-select";
import { getSearchViewingContexts } from "@/lib/search-rule-utils";
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
} from "@/components/ui-primitives/select";

const VIEWING_CONTEXT_OPTIONS = [
  { value: "media", label: "media viewer" },
  { value: "preview", label: "preview" },
  { value: "client api", label: "Client API" },
] satisfies Array<{ value: SearchViewingContext; label: string }>;

const QUERY_BUILDER_VALUE_WIDTH = cn("max-w-2xl min-w-40 flex-1 basis-40");
const QUERY_BUILDER_LINE_WIDTH = cn("w-full max-w-5xl");
const QUERY_BUILDER_DROPDOWN_HEIGHT_STYLE = {
  "--qb-dropdown-max-height": "min(60dvh, var(--available-height))",
  "--qb-dropdown-list-max-height": "calc(var(--qb-dropdown-max-height) - 3rem)",
} as CSSProperties;
const QUERY_BUILDER_DROPDOWN_CONTENT_CLASSNAME = cn(
  "max-h-(--qb-dropdown-max-height) overflow-hidden p-0",
);
const QUERY_BUILDER_DROPDOWN_COMMAND_CLASSNAME = cn(
  "max-h-(--qb-dropdown-max-height)",
);
const QUERY_BUILDER_DROPDOWN_LIST_CLASSNAME = cn(
  "max-h-(--qb-dropdown-list-max-height) min-h-0 flex-1",
);
const QUERY_BUILDER_SELECT_CONTENT_CLASSNAME =
  "p-1 rounded-4xl ring-foreground/10";
const QUERY_BUILDER_SELECT_ITEM_CLASSNAME = "rounded-lg";

type QueryBuilderFieldContext = {
  fieldGroups?: Array<OptionGroup<Field>>;
};

type MetadataOption<T extends string> = {
  value: T;
  label: string;
};

function getFieldContext(context: unknown): QueryBuilderFieldContext {
  return context && typeof context === "object" ? context : {};
}

// ---------------------------------------------------------------------------
// Field selector
// ---------------------------------------------------------------------------

/** Field selector — QBSelect with namespace colors enabled.
 *  Hides entirely for tag rules (added via "Add tag" button).
 */
export function QBFieldSelect(props: VersatileSelectorProps) {
  if (props.value === "tag") return null;

  const fieldOptions = isOptionGroupArray(props.options)
    ? (props.options as Array<OptionGroup<Field>>)
    : fieldGroups;
  const selectedSystemTag = getSelectedSystemTagForRule(
    String(props.value),
    props.rule?.operator,
    fieldOptions,
  );

  const filtered = useMemo(() => {
    if (!isOptionGroupArray(props.options)) return props.options;
    return buildSystemFieldSelectorGroups(fieldOptions);
  }, [fieldOptions, props.options]);
  return (
    <QBSelect
      {...props}
      options={filtered as typeof props.options}
      displayValue={selectedSystemTag}
      colorLabels
      systemFieldGroups={fieldOptions}
    />
  );
}

// ---------------------------------------------------------------------------
// Operator selector
// ---------------------------------------------------------------------------

/** Operator selector — hides for 1 option, negate button for 2, combobox for 3+ */
export function QBOperatorSelect(props: VersatileSelectorProps) {
  const flatOptions = isOptionGroupArray(props.options)
    ? (props.options as Array<{ options: Array<unknown> }>).flatMap(
        (g) => g.options,
      )
    : (props.options as Array<{ name: string; label: string }>);

  if (flatOptions.length <= 1) return null;

  // Two options -> show the selected predicate and a negate action.
  if (flatOptions.length === 2) {
    const [first, second] = flatOptions as Array<{
      name: string;
      label: string;
    }>;
    const selected = props.value === second.name ? second : first;
    const next = props.value === second.name ? first : second;
    const hasSystemPredicateChoices =
      typeof props.rule?.field === "string" &&
      first.name === "has" &&
      second.name === "has_not" &&
      fieldHasSystemPredicateChoices(props.rule.field);

    return (
      <div className="inline-flex min-w-0 items-center gap-1.5">
        {!hasSystemPredicateChoices && (
          <span className="min-w-0 truncate px-1.5 text-sm">
            {selected.label}
          </span>
        )}
        <Button
          variant="ghost"
          size="icon-sm"
          className="shrink-0"
          onClick={() => props.handleOnChange(next.name)}
          disabled={props.disabled}
          type="button"
          title={`Change to ${next.label}`}
          aria-label={`Negate: change to ${next.label}`}
        >
          <IconPlusMinus className="size-5" />
        </Button>
      </div>
    );
  }

  const rule = props.rule;
  if (rule?.field === "num_namespace_tags" || rule?.field === "tag_as_number") {
    return (
      <NamespaceOperatorSelect
        {...props}
        rule={rule}
        includeAnyNamespace={rule.field === "tag_as_number"}
      />
    );
  }

  if (rule?.field === "num_file_relationships") {
    return <RelationshipTypeOperatorSelect {...props} rule={rule} />;
  }

  if (rule && (rule.field === "views" || rule.field === "viewtime")) {
    return <ViewingContextOperatorSelect {...props} rule={rule} />;
  }

  return <QBSelect {...props} />;
}

function updateRuleMetadata(
  props: Pick<VersatileSelectorProps, "schema">,
  rule: RuleType,
  metadata: Record<string, unknown>,
) {
  const query = props.schema.getQuery();
  props.schema.dispatchQuery(
    updateRuleById(query, rule.id!, { ...rule, ...metadata }),
  );
}

function NamespaceOperatorSelect({
  rule,
  includeAnyNamespace,
  ...props
}: VersatileSelectorProps & {
  rule: RuleType;
  includeAnyNamespace: boolean;
}) {
  return (
    <>
      <NamespaceSelect
        ariaLabel="Tag namespace"
        includeUnnamespaced
        includeAnyNamespace={includeAnyNamespace}
        className={QUERY_BUILDER_VALUE_WIDTH}
        disabled={props.disabled}
        value={
          "tagNamespace" in rule && typeof rule.tagNamespace === "string"
            ? rule.tagNamespace
            : ""
        }
        onChange={(tagNamespace) =>
          updateRuleMetadata(props, rule, { tagNamespace })
        }
      />
      <QBSelect {...props} rule={rule} />
    </>
  );
}

function MetadataSelect<T extends string>({
  value,
  options,
  ariaLabel,
  placeholder,
  disabled,
  onChange,
}: {
  value: T | undefined;
  options: ReadonlyArray<MetadataOption<T>>;
  ariaLabel: string;
  placeholder: string;
  disabled?: boolean;
  onChange: (value: T) => void;
}) {
  const selected = options.find((option) => option.value === value);
  return (
    <Select
      value={value}
      onValueChange={(nextValue) => {
        const option = options.find(
          (candidate) => candidate.value === nextValue,
        );
        if (option) onChange(option.value);
      }}
    >
      <SelectTrigger
        aria-label={ariaLabel}
        className={QUERY_BUILDER_VALUE_WIDTH}
        disabled={disabled}
      >
        <span className="truncate">{selected?.label ?? placeholder}</span>
      </SelectTrigger>
      <SelectContent
        align="start"
        alignItemWithTrigger={false}
        className={QUERY_BUILDER_SELECT_CONTENT_CLASSNAME}
      >
        {options.map((option) => (
          <SelectItem
            key={option.value}
            value={option.value}
            className={QUERY_BUILDER_SELECT_ITEM_CLASSNAME}
          >
            {option.label}
          </SelectItem>
        ))}
      </SelectContent>
    </Select>
  );
}

function RelationshipTypeOperatorSelect({
  rule,
  ...props
}: VersatileSelectorProps & { rule: RuleType }) {
  const relationshipType =
    "relationshipType" in rule && typeof rule.relationshipType === "string"
      ? rule.relationshipType
      : undefined;
  return (
    <>
      <MetadataSelect
        value={relationshipType}
        options={FILE_RELATIONSHIP_TYPE_OPTIONS}
        ariaLabel="File relationship type"
        placeholder="Relationship type"
        disabled={props.disabled}
        onChange={(nextRelationshipType) =>
          updateRuleMetadata(props, rule, {
            relationshipType: nextRelationshipType,
          })
        }
      />
      <QBSelect {...props} rule={rule} />
    </>
  );
}

function ViewingContextOperatorSelect({
  rule,
  ...props
}: VersatileSelectorProps & { rule: RuleType }) {
  const viewingContexts = getSearchViewingContexts(rule);
  return (
    <>
      <div className={cn("flex items-center gap-2", QUERY_BUILDER_VALUE_WIDTH)}>
        <span aria-hidden="true" className="text-muted-foreground text-sm">
          in
        </span>
        <Select
          multiple
          disabled={props.disabled}
          value={viewingContexts}
          onValueChange={(nextViewingContexts) =>
            updateRuleMetadata(props, rule, {
              viewingContexts: nextViewingContexts,
            })
          }
        >
          <SelectTrigger
            aria-label="Viewing contexts"
            className="min-w-0 flex-1"
          >
            <span className="truncate">
              {viewingContexts.length === VIEWING_CONTEXT_OPTIONS.length
                ? "all contexts"
                : VIEWING_CONTEXT_OPTIONS.filter((option) =>
                    viewingContexts.includes(option.value),
                  )
                    .map((option) => option.label)
                    .join(", ")}
            </span>
          </SelectTrigger>
          <SelectContent
            align="start"
            alignItemWithTrigger={false}
            className={QUERY_BUILDER_SELECT_CONTENT_CLASSNAME}
          >
            {VIEWING_CONTEXT_OPTIONS.map((option) => (
              <SelectItem
                key={option.value}
                value={option.value}
                className={QUERY_BUILDER_SELECT_ITEM_CLASSNAME}
                disabled={
                  viewingContexts.length === 1 &&
                  viewingContexts.includes(option.value)
                }
              >
                {option.label}
              </SelectItem>
            ))}
          </SelectContent>
        </Select>
      </div>
      <QBSelect {...props} rule={rule} />
    </>
  );
}

// ---------------------------------------------------------------------------
// Main select combobox
// ---------------------------------------------------------------------------

type OptionItem = SystemFieldOption;
type OptionGroupItem = SystemFieldOptionGroup;

/**
 * Shared drill-down Command content used by both QBSelect and
 * SystemFieldCombobox. Renders grouped options with category drill-down,
 * fuzzy search, and namespace-colored labels.
 */
function DrillDownCommandContent({
  groups,
  flatOptions,
  selectedValue,
  searchPlaceholder,
  onSelect,
}: {
  groups: Array<OptionGroupItem> | null;
  flatOptions: Array<OptionItem> | null;
  selectedValue?: string;
  searchPlaceholder?: string;
  onSelect: (name: string) => void;
}) {
  const [activePage, setActivePage] = useState<string | null>(null);
  const [search, setSearch] = useState("");

  const optionLabel = (option: OptionItem) =>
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
              {[...groups]
                .sort(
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

/** Combobox using Popover + Command — used for field + operator.
 *  For grouped options (field selector): shows categories first, drill into a
 *  category to see its fields. Typing in search searches everything flat.
 *  For flat options (operator selector): shows all options directly.
 */
export function QBSelect({
  handleOnChange,
  options,
  value,
  displayValue,
  title,
  disabled,
  className,
  colorLabels,
  rule,
  schema,
  systemFieldGroups = fieldGroups,
}: VersatileSelectorProps & {
  colorLabels?: boolean;
  displayValue?: string;
  systemFieldGroups?: Array<OptionGroup<Field>>;
}) {
  const [open, setOpen] = useState(false);

  const { onChange, val } = useValueSelector({
    handleOnChange,
    listsAsArrays: false,
    multiple: false,
    value,
  });

  const isGrouped = isOptionGroupArray(options);
  const groups = isGrouped ? (options as Array<OptionGroupItem>) : null;
  const flatOptions = !isGrouped ? (options as Array<OptionItem>) : null;

  const selectedLabel = useMemo(() => {
    if (groups) {
      for (const og of groups) {
        const found = og.options.find((o) => o.name === val);
        if (found) return getFieldHydrusLabel(found.name);
      }
    } else if (flatOptions) {
      const found = flatOptions.find((o) => o.name === val);
      if (found) return found.label;
    }
    return null;
  }, [options, groups, flatOptions, val]);
  const displayedLabel = displayValue ?? selectedLabel;
  const selectedColor = useTagColor(displayedLabel ?? "");
  const selectedBadgeStyle: CSSProperties = {
    "--badge-overlay": selectedColor,
  };
  const selectedOverlayStyle =
    colorLabels && displayedLabel ? selectedBadgeStyle : undefined;

  const handleSelect = (name: string) => {
    if (name.startsWith("system:") && rule?.id) {
      const resolved = systemTagToRule(name, systemFieldGroups);
      if (resolved) {
        const query = schema.getQuery();
        const updated = updateRuleById(query, rule.id, {
          ...rule,
          ...resolved,
        });
        schema.dispatchQuery(updated);
        setOpen(false);
        return;
      }
    }

    onChange(name);
    setOpen(false);
  };

  return (
    <Popover open={open} onOpenChange={setOpen}>
      <PopoverTrigger
        disabled={disabled}
        className={cn(
          "border-input bg-input/30 focus-visible:border-ring focus-visible:ring-ring/50 inline-flex max-w-2xl min-w-40 flex-1 basis-40 cursor-pointer items-center justify-between gap-1.5 rounded-lg border px-3 text-sm transition-colors outline-none focus-visible:ring-[3px] disabled:opacity-50",
          cn("h-9"),
          selectedOverlayStyle &&
            "border-(--badge-overlay)/30 bg-[color-mix(in_srgb,var(--badge-overlay)_20%,transparent)] text-(--badge-overlay) hover:bg-[color-mix(in_srgb,var(--badge-overlay)_25%,transparent)]",
          className,
        )}
        style={selectedOverlayStyle}
        aria-label={title}
      >
        <span className="truncate">{displayedLabel ?? title ?? "Select…"}</span>
        <IconChevronDown
          className={cn(
            "size-4 shrink-0",
            selectedOverlayStyle
              ? "text-(--badge-overlay)"
              : "text-muted-foreground",
          )}
        />
      </PopoverTrigger>
      <PopoverContent
        className={cn(
          flatOptions
            ? "w-(--anchor-width) max-w-[calc(100dvw-1rem)]"
            : "w-96 max-w-[calc(100dvw-1rem)]",
          QUERY_BUILDER_DROPDOWN_CONTENT_CLASSNAME,
        )}
        style={QUERY_BUILDER_DROPDOWN_HEIGHT_STYLE}
        align={flatOptions ? "start" : "end"}
        side="bottom"
        sideOffset={flatOptions ? 8 : 4}
        positionMethod="fixed"
      >
        <DrillDownCommandContent
          groups={groups}
          flatOptions={flatOptions}
          selectedValue={val as string}
          searchPlaceholder={`Search ${title?.toLowerCase() ?? ""}…`}
          onSelect={handleSelect}
        />
      </PopoverContent>
    </Popover>
  );
}

// ---------------------------------------------------------------------------
// Action button
// ---------------------------------------------------------------------------

export function AddOrGroupButton({
  className,
  title,
  onClick,
  disabled,
  ariaLabel = "Add OR group",
}: {
  className?: string;
  title?: string;
  onClick?: MouseEventHandler<HTMLButtonElement>;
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

/** Action button using our Button primitive */
export function QBActionElement({
  handleOnClick,
  title,
  testID,
  disabled,
  disabledTranslation,
  className,
  level,
  context,
}: ActionProps) {
  const isRemoveRule = testID === "remove-rule";
  const isRemoveGroup = testID === "remove-group";
  const isAddGroup = testID === "add-group";
  const isAddRule = testID === "add-rule";

  if (isRemoveRule) {
    return (
      <Button
        variant="ghost"
        size="icon-sm"
        className={cn("text-destructive shrink-0", className)}
        title={
          disabledTranslation && disabled ? disabledTranslation.title : title
        }
        aria-label={title?.includes("group") ? "Remove group" : "Remove"}
        onClick={(e) => handleOnClick(e)}
        disabled={disabled && !disabledTranslation}
        type="button"
      >
        <IconTrash className="size-5" />
      </Button>
    );
  }

  if (isRemoveGroup) {
    return (
      <Button
        variant="outline"
        size="sm"
        className={cn("text-destructive w-auto shrink-0 px-2.5", className)}
        title={
          disabledTranslation && disabled ? disabledTranslation.title : title
        }
        aria-label="Remove group"
        onClick={(e) => handleOnClick(e)}
        disabled={disabled && !disabledTranslation}
        type="button"
      >
        <IconTrash data-icon="inline-start" className="size-5" />
        <span className="hidden @sm:inline">Remove</span>
        <span>OR</span>
        <span className="hidden @xs:inline">group</span>
      </Button>
    );
  }

  if (isAddGroup) {
    // Only allow adding OR groups at root level (level 0).
    // Sub-groups (level >= 1) cannot have nested groups.
    if (level > 0) return null;
    return (
      <AddOrGroupButton
        className={className}
        title={title}
        onClick={(e) => handleOnClick(e)}
        disabled={disabled}
      />
    );
  }

  if (isAddRule) {
    const fieldContext = getFieldContext(context);
    const activeFieldGroups = fieldContext.fieldGroups;
    return (
      <SystemFieldCombobox
        className={className}
        disabled={disabled}
        fieldGroups={activeFieldGroups}
        onSelect={(fieldName) =>
          handleOnClick(undefined, {
            fieldGroups: activeFieldGroups,
            inlineTag: fieldName,
          })
        }
      />
    );
  }

  return null;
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

// ---------------------------------------------------------------------------
// Value editor
// ---------------------------------------------------------------------------

/** Value editor using our Input primitive */
export function QBValueEditor(props: ValueEditorProps) {
  const { field, fieldData, value, handleOnChange, values, title, disabled } =
    props;
  const operator = props.rule.operator;

  // Has/does-not-have fields and no-value operators need no value input
  if (isNoValueField(field, operator)) {
    return null;
  }

  if (field === "similar_to") {
    const rule = props.rule;
    return (
      <>
        <TextValueEditor
          type="text"
          value={
            "similarHash" in rule && typeof rule.similarHash === "string"
              ? rule.similarHash
              : ""
          }
          onChange={(similarHash) =>
            updateRuleMetadata(props, rule, { similarHash })
          }
          disabled={disabled}
          title="Reference hash"
          name="hyaway-spb-similar-hash"
        />
        <SimilarityDistanceSelect
          value={String(value ?? "")}
          onChange={handleOnChange}
          disabled={disabled}
          className={QUERY_BUILDER_VALUE_WIDTH}
        />
      </>
    );
  }

  // Rating fields — render type-specific value editors with icons
  if (isRatingFieldName(field) && fieldData.ratingService) {
    const service = fieldData.ratingService as RatingServiceInfo;
    const serviceKey = fieldData.ratingServiceKey as string;

    if (isLikeRatingService(service)) {
      return (
        <LikeDislikeValueEditor
          value={value}
          onChange={handleOnChange}
          serviceKey={serviceKey}
          service={service}
          disabled={disabled}
        />
      );
    }

    if (isNumericalRatingService(service)) {
      return (
        <NumericalValueEditor
          value={value}
          onChange={handleOnChange}
          serviceKey={serviceKey}
          service={service}
          disabled={disabled}
        />
      );
    }

    // Inc/Dec — plain number input with service icon
    return (
      <IncDecValueEditor
        value={value}
        onChange={handleOnChange}
        service={service}
        disabled={disabled}
      />
    );
  }

  // Tag field — plain text input (user types the tag)
  if (field === "tag") {
    const fieldContext = getFieldContext(props.context);
    const activeFieldGroups = fieldContext.fieldGroups;
    return (
      <TagValueEditor
        value={value ?? ""}
        onChange={handleOnChange}
        disabled={disabled}
        systemTagSuggestions={
          activeFieldGroups
            ? buildSystemTagSuggestions(activeFieldGroups)
            : undefined
        }
        onSystemSelect={(systemTag) => {
          const resolved = systemTagToRule(systemTag, activeFieldGroups);
          if (!resolved) return;
          const query = props.schema.getQuery();
          const updated = updateRuleById(query, props.rule.id!, {
            ...props.rule,
            ...resolved,
          });
          props.schema.dispatchQuery(updated);
        }}
      />
    );
  }

  // Select-based value editors
  if (fieldData.valueEditorType === "select" && values) {
    return (
      <QBSelect
        handleOnChange={handleOnChange}
        options={values}
        value={value ?? ""}
        title={title}
        disabled={disabled}
        path={props.path}
        level={props.level}
        schema={props.schema}
        rule={props.rule}
      />
    );
  }

  return (
    <TextValueEditor
      type={fieldData.inputType === "number" ? "number" : "text"}
      value={value ?? ""}
      onChange={handleOnChange}
      disabled={disabled}
      title={title}
      name={`hyaway-spb-${field}`}
    />
  );
}

function TextValueEditor({
  type,
  value,
  onChange,
  disabled,
  title,
  name,
}: {
  type: "number" | "text";
  value: string;
  onChange: (val: string) => void;
  disabled?: boolean;
  title?: string;
  name: string;
}) {
  const [inputValue, setInputValue] = useState(value);
  const inputValueRef = useRef(value);

  useEffect(() => {
    setInputValue(value);
    inputValueRef.current = value;
  }, [value]);

  const commitValue = useCallback(
    (nextValue = inputValueRef.current) => {
      if (nextValue !== value) {
        onChange(nextValue);
      }
    },
    [onChange, value],
  );

  const handleChange = useCallback((nextValue: string) => {
    inputValueRef.current = nextValue;
    setInputValue(nextValue);
  }, []);

  return (
    <Input
      type={type}
      className={QUERY_BUILDER_VALUE_WIDTH}
      name={name}
      value={inputValue}
      disabled={disabled}
      title={title}
      autoComplete="off"
      onChange={(e) => handleChange(e.target.value)}
      onBlur={() => commitValue()}
      onKeyDown={(e) => {
        if (isImeConfirmingEnter(e.nativeEvent)) return;
        if (e.key === "Enter") {
          e.preventDefault();
          const nextValue = e.currentTarget.value;
          inputValueRef.current = nextValue;
          commitValue(nextValue);
          e.currentTarget.blur();
        }
      }}
    />
  );
}

// ---------------------------------------------------------------------------
// Rating value editors
// ---------------------------------------------------------------------------

/** Like/dislike value: two icon toggle buttons for liked / disliked */
function LikeDislikeValueEditor({
  value,
  onChange,
  serviceKey,
  service,
  disabled,
}: {
  value: string;
  onChange: (val: string) => void;
  serviceKey: string;
  service: RatingServiceInfo;
  disabled?: boolean;
}) {
  const { filled: FilledIcon, outline: OutlineIcon } = useShapeIcons(
    serviceKey,
    service.star_shape,
  );
  const likeColors = getLikeColors(service);
  const dislikeColors = getDislikeColors(service);

  return (
    <div className="flex items-center gap-1">
      <Button
        variant="ghost"
        size="icon-sm"
        className={cn("size-9 p-0", value === "liked" && "bg-muted")}
        onClick={() => onChange("liked")}
        disabled={disabled}
        aria-label="Liked"
        aria-pressed={value === "liked"}
        type="button"
      >
        {value === "liked" ? (
          <FilledIcon
            className="size-5"
            style={{ color: likeColors.brush, stroke: likeColors.pen }}
            strokeWidth={1.5}
          />
        ) : (
          <OutlineIcon className="size-5" />
        )}
      </Button>
      <Button
        variant="ghost"
        size="icon-sm"
        className={cn("size-9 p-0", value === "disliked" && "bg-muted")}
        onClick={() => onChange("disliked")}
        disabled={disabled}
        aria-label="Disliked"
        aria-pressed={value === "disliked"}
        type="button"
      >
        <span
          className="relative"
          style={
            value === "disliked"
              ? { color: dislikeColors.brush, stroke: dislikeColors.pen }
              : undefined
          }
        >
          {value === "disliked" ? (
            <FilledIcon className="size-5" strokeWidth={1.5} />
          ) : (
            <OutlineIcon className="size-5" />
          )}
          <IconBackslash
            className="text-background pointer-events-none absolute -inset-1.5 size-8"
            strokeWidth={3}
          />
          <IconBackslash
            className="pointer-events-none absolute -inset-1.5 size-8"
            style={
              value === "disliked" ? { color: dislikeColors.brush } : undefined
            }
            strokeWidth={1.5}
          />
        </span>
      </Button>
    </div>
  );
}

/** Numerical rating value: star picker using NumericalRatingControl */
function NumericalValueEditor({
  value,
  onChange,
  serviceKey,
  service,
  disabled,
}: {
  value: string;
  onChange: (val: string) => void;
  serviceKey: string;
  service: RatingServiceInfo;
  disabled?: boolean;
}) {
  const numValue = value === "" ? null : Number(value);
  const filledColors = getNumericalFilledColors(service);
  const svc = service as {
    min_stars: number;
    max_stars: number;
    star_shape: StarShape;
  };

  return (
    <NumericalRatingControl
      value={numValue}
      minStars={svc.min_stars}
      maxStars={svc.max_stars}
      serviceKey={serviceKey}
      starShape={svc.star_shape}
      onChange={(v) => onChange(v === null ? "" : String(v))}
      disabled={disabled}
      size="compact"
      filledColors={filledColors}
    />
  );
}

/** Inc/Dec rating value: +/- control with editable middle field */
function IncDecValueEditor({
  value,
  onChange,
  service,
  disabled,
}: {
  value: string;
  onChange: (val: string) => void;
  service: RatingServiceInfo;
  disabled?: boolean;
}) {
  const numValue = value === "" ? 0 : Number(value);
  const theme = useActiveTheme();
  const incDecColors = getIncDecPositiveColors(service);
  const incDecOverlayColor = getThemeAdjustedColorFromHex(
    incDecColors?.brush,
    theme,
  );

  return (
    <div
      className="flex items-center gap-1.5"
      role="group"
      aria-label={`Rating: ${numValue}`}
    >
      <Button
        variant="outline"
        size="icon-sm"
        className="p-0"
        onClick={() => onChange(String(Math.max(0, numValue - 1)))}
        disabled={disabled || numValue <= 0}
        aria-label="Decrease"
      >
        <IconMinus aria-hidden className="size-5" />
      </Button>
      <Input
        type="number"
        min={0}
        className={cn(
          "h-9 w-16 [appearance:textfield] rounded-lg text-center tabular-nums [&::-webkit-inner-spin-button]:appearance-none [&::-webkit-outer-spin-button]:appearance-none",
          incDecOverlayColor &&
            "border-(--badge-overlay)/50 text-(--badge-overlay)",
        )}
        style={
          incDecOverlayColor
            ? { "--badge-overlay": incDecOverlayColor }
            : undefined
        }
        value={numValue}
        onChange={(e) => {
          const v = e.target.value === "" ? "0" : e.target.value;
          const n = Math.max(0, Number(v));
          onChange(String(Number.isNaN(n) ? 0 : n));
        }}
        disabled={disabled}
      />
      <Button
        variant="outline"
        size="icon-sm"
        className="p-0"
        onClick={() => onChange(String(numValue + 1))}
        disabled={disabled}
        aria-label="Increase"
      >
        <IconPlus aria-hidden className="size-5" />
      </Button>
    </div>
  );
}

// ---------------------------------------------------------------------------
// Tag value editor
// ---------------------------------------------------------------------------

/** Walk the query tree and replace the rule matching the given id. */
function updateRuleById(
  query: RuleGroupTypeAny,
  ruleId: string,
  newRule: RuleType,
): RuleGroupTypeAny {
  const rules = (query as { rules: Array<RuleType | RuleGroupTypeAny> }).rules;
  return {
    ...query,
    rules: rules.map((r) => {
      if ((r as RuleType).id === ruleId) return newRule;
      if ("rules" in r) return updateRuleById(r, ruleId, newRule);
      return r;
    }),
  } as RuleGroupTypeAny;
}

function TagValueEditor({
  value,
  onChange,
  onSystemSelect,
  systemTagSuggestions,
  disabled,
}: {
  value: string;
  onChange: (val: string) => void;
  onSystemSelect?: (systemTag: string) => void;
  systemTagSuggestions?: Array<SystemTagSuggestion>;
  disabled?: boolean;
}) {
  const [inputValue, setInputValue] = useState(value);
  const inputValueRef = useRef(value);

  useEffect(() => {
    setInputValue(value);
    inputValueRef.current = value;
  }, [value]);

  const commitValue = useCallback(
    (nextValue = inputValueRef.current) => {
      if (nextValue !== value) {
        onChange(nextValue);
      }
    },
    [onChange, value],
  );

  const handleChange = useCallback((nextValue: string) => {
    inputValueRef.current = nextValue;
    setInputValue(nextValue);
  }, []);

  const handleCommit = useCallback(
    (nextValue: string) => {
      inputValueRef.current = nextValue;
      setInputValue(nextValue);
      commitValue(nextValue);
    },
    [commitValue],
  );

  const handleSelect = useCallback(
    (tag: string) => {
      const selected = inputValueRef.current.trimStart().startsWith("-")
        ? `-${tag}`
        : tag;
      setInputValue(selected);
      handleCommit(selected);
    },
    [handleCommit],
  );

  const handleToggleNegation = useCallback(() => {
    const currentValue = inputValueRef.current;
    const toggled = currentValue.trimStart().startsWith("-")
      ? currentValue.replace(/^-/, "")
      : `-${currentValue}`;

    setInputValue(toggled);
    handleCommit(toggled);
  }, [handleCommit]);

  const isNegated = inputValue.trimStart().startsWith("-");

  return (
    <>
      <TagAutocompleteInput
        className="relative max-w-2xl min-w-0 flex-1 basis-full @md:min-w-48 @md:basis-48"
        value={inputValue}
        onChange={handleChange}
        onSelect={(tag) => {
          if (onSystemSelect && tag.startsWith("system:")) {
            onSystemSelect(tag);
          } else {
            handleSelect(tag);
          }
        }}
        onSubmit={(tag) => handleCommit(tag)}
        onBlur={(tag) => handleCommit(tag)}
        disabled={disabled}
        placeholder="(empty)"
        ariaLabel="Tag predicate value"
        name="hyaway-spb-tag"
        submitEmptyOnBlur
        submitEmptyOnEnter
        systemTagSuggestions={systemTagSuggestions}
      />
      <Button
        variant="ghost"
        size="icon-sm"
        className={cn("size-9", "shrink-0")}
        onClick={handleToggleNegation}
        disabled={disabled}
        type="button"
        title={isNegated ? "Include tag" : "Exclude tag"}
        aria-label={isNegated ? "Include tag" : "Exclude tag"}
      >
        <IconPlusMinus className="size-5" />
      </Button>
    </>
  );
}

// ---------------------------------------------------------------------------
// Combinator selector
// ---------------------------------------------------------------------------

/** Combinator label with separator lines. */
export function CombinatorSeparator({ text }: { text: string }) {
  const isOrGroupCombinator = text === "or";

  return (
    <div
      className={cn(
        "flex items-center",
        QUERY_BUILDER_LINE_WIDTH,
        isOrGroupCombinator && "max-w-[calc(var(--container-5xl)-1rem)]",
      )}
    >
      <div className={cn("flex w-full max-w-2xl items-center")}>
        <div
          className={cn(
            "bg-border h-px flex-1",
            isOrGroupCombinator
              ? "max-w-[calc(var(--container-2xl)/2-2.25rem)]"
              : "max-w-[calc(var(--container-2xl)/2)]",
          )}
        />
        <span className="text-muted-foreground px-3 text-sm font-medium">
          {text}
        </span>
        <div className={cn("bg-border h-px flex-1")} />
      </div>
      <div className="bg-border h-px flex-1" />
    </div>
  );
}

export function QBCombinatorSelect(props: VersatileSelectorProps) {
  const { level } = props;
  return <CombinatorSeparator text={level === 0 ? "and" : "or"} />;
}

// ---------------------------------------------------------------------------
// Classnames for QueryBuilder layout
// ---------------------------------------------------------------------------

export const controlClassnames = {
  queryBuilder: "@container",
  ruleGroup:
    "qb-group flex flex-col gap-2 rounded-lg border border-border/50 bg-muted/20 p-2 [&_.qb-group]:ml-1 [&_.qb-group]:rounded-none [&_.qb-group]:border-0 [&_.qb-group]:border-l-4 [&_.qb-group]:border-l-primary",
  header: "flex flex-wrap items-center gap-2",
  addRule: "inline-flex w-auto shrink-0",
  addGroup: "inline-flex w-auto shrink-0",
  body: "flex flex-col gap-0",
  rule: cn("flex flex-wrap items-center gap-2", QUERY_BUILDER_LINE_WIDTH),
  combinators: "",
  betweenRules: cn("my-2 @md:my-1", QUERY_BUILDER_LINE_WIDTH),
  dragHandle: "hidden",
  notToggle: "hidden",
  lock: "hidden",
  cloneGroup: "hidden",
  cloneRule: "hidden",
  shiftActions: "hidden",
  valueSource: "hidden",
  value: QUERY_BUILDER_VALUE_WIDTH,
  removeRule: "shrink-0",
};
