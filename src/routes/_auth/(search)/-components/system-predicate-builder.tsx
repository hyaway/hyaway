// Copyright 2026 hyAway contributors
// SPDX-License-Identifier: Apache-2.0

import { useCallback, useEffect, useMemo, useState } from "react";
import { IconChevronDown, IconChevronUp } from "@tabler/icons-react";
import { generateID } from "@react-querybuilder/core";
import {
  QueryBuilder,
  RuleGroupBodyComponents,
  RuleGroupHeaderComponents,
  useRuleGroup,
  useStopEventPropagation,
} from "react-querybuilder";
import {
  FILE_SERVICE_TYPES,
  buildRatingFieldGroups,
  buildSystemTagSuggestions,
  fieldGroups,
} from "../-lib/query-builder-fields";
import {
  getSearchSortColorHex,
  getSearchSortLabel,
} from "../-lib/search-sort-config";
import { useSearchPageState } from "../-hooks/use-search-page-state";
import {
  enforceCombinators,
  getFocusedRootBodyProps,
  getQueryBuilderRootContext,
  getRootSearchEntries,
  getRootSectionId,
  handleAddGroup,
  handleAddRule,
} from "../-lib/system-predicate-builder-helpers";
import {
  AddOrGroupButton,
  CombinatorSeparator,
  QBActionElement,
  QBCombinatorSelect,
  QBFieldSelect,
  QBOperatorSelect,
  QBValueEditor,
  SystemFieldCombobox,
  controlClassnames,
} from "./query-builder-controls";
import { InstantSearchSwitch } from "./instant-search-switch";
import { SearchActions } from "./search-builder-actions";
import { SearchSortTag } from "./search-sort-tag";
import { SortSection } from "./sort-select";
import type { ComponentProps, ReactNode } from "react";
import type {
  AddRuleContext,
  PickedSearchSection,
  QueryBuilderRootContext,
  RootSearchSectionId,
  StagedSearchEntry,
} from "../-lib/system-predicate-builder-helpers";
import type { SystemTagSuggestion } from "../-lib/query-builder-fields";
import type { SortConfig } from "@/stores/search-defaults";
import type {
  Field,
  OptionGroup,
  RuleGroupProps,
  RuleGroupType,
  RuleType,
  UseRuleGroup,
} from "react-querybuilder";
import type { RovingTagButtonProps } from "@/components/tag/tag-list-focus";
import { useGetServicesQuery } from "@/integrations/hydrus-api/queries/services";
import { useRatingServices } from "@/integrations/hydrus-api/queries/use-rating-services";
import {
  Collapsible,
  CollapsibleContent,
  CollapsibleTrigger,
} from "@/components/ui-primitives/collapsible";
import { Badge } from "@/components/ui-primitives/badge";
import {
  Select,
  SelectContent,
  SelectGroup,
  SelectItem,
  SelectTrigger,
} from "@/components/ui-primitives/select";
import {
  SELECTED_TAG_BADGE_CLASSNAME,
  SELECTED_TAG_BADGE_TRIGGER_CLASSNAME,
  useSelectedTagBadgeStyle,
} from "@/components/tag/tag-badge-selection";
import { OrTagBadge, TagBadgeFromString } from "@/components/tag/tag-badge";
import { TagAutocompleteInput } from "@/components/tag/tag-autocomplete-input";
import { useRovingTagActionTriggers } from "@/components/tag/tag-list-focus";
import { getThemeAdjustedColorFromHex } from "@/lib/color-utils";
import { cn } from "@/lib/utils";
import { normalizeSearchViewingStatsQuery } from "@/lib/search-rule-utils";
import {
  useSearchDirty,
  useSearchQueriesActions,
  useSearchQueryEntry,
} from "@/stores/search-queries-store";
import { isNamespaceSortConfig } from "@/stores/search-defaults";
import { useActiveTheme } from "@/stores/theme-store";

export type { SortConfig } from "./sort-select";

const FOCUSED_ROOT_QUERY_BUILDER_CLASSNAME = cn(
  "*:data-[level='0']:border-0",
  "*:data-[level='0']:bg-transparent",
  "*:data-[level='0']:p-0",
);

const STAGED_OR_GROUP_BUTTON_CLASSNAME = cn(
  "group/staged-or inline-flex flex-wrap gap-1.5 rounded-4xl",
  "border-0 bg-transparent text-inherit outline-none",
  "focus-visible:ring-[3px] focus-visible:ring-(--selected-tag-focus)",
  "focus-visible:ring-offset-background focus-visible:ring-offset-2",
);

const STAGED_TAG_BUTTON_CLASSNAME = cn(
  "inline-flex rounded-4xl border-0 bg-transparent p-0 text-inherit outline-none",
);

const STAGED_OR_GROUP_BADGE_CLASSNAME = cn(
  "group-hover/staged-or:before:bg-[color-mix(in_srgb,var(--badge-overlay)_25%,transparent)]",
);

const PICKED_STAGED_OR_GROUP_BADGE_CLASSNAME = cn(
  STAGED_OR_GROUP_BADGE_CLASSNAME,
  "border-(--badge-overlay)",
);

const SEARCH_BUILDER_SELECT_CONTENT_STYLE = {
  "--search-builder-select-max-height": "min(60dvh, var(--available-height))",
} as ComponentProps<typeof SelectContent>["style"];

// ---------------------------------------------------------------------------
// Inline tag input rendered at the bottom of each rule group body
// ---------------------------------------------------------------------------

function SearchPredicateInput({
  className,
  inputClassName,
  ariaLabel = "Add tag or system predicate",
  name,
  onAdd,
  systemTagSuggestions,
}: {
  className?: string;
  inputClassName?: string;
  ariaLabel?: string;
  name: string;
  onAdd: (tag: string) => void;
  systemTagSuggestions?: Array<SystemTagSuggestion>;
}) {
  return (
    <TagAutocompleteInput
      className={cn("relative", className)}
      inputClassName={cn("h-9 min-w-0", inputClassName)}
      placeholder="Add tag or system predicate"
      ariaLabel={ariaLabel}
      name={name}
      onSelect={onAdd}
      onSubmit={onAdd}
      onBlur={onAdd}
      clearOnSelect
      systemTagSuggestions={systemTagSuggestions}
    />
  );
}

function QBRuleGroupBody(props: RuleGroupProps & UseRuleGroup) {
  const rootContext = getQueryBuilderRootContext(props.context);
  const isRootGroup = props.path.length === 0;
  const showInlineInput =
    !isRootGroup || rootContext?.rootBuilderOpen !== false;
  const bodyProps = useMemo(
    () => getFocusedRootBodyProps(props, rootContext),
    [props, rootContext],
  );

  const handleInlineSelect = useCallback(
    (tag: string) => {
      props.addRule(undefined, {
        fieldGroups: rootContext?.fieldGroups,
        inlineTag: tag,
      });
    },
    [props.addRule, rootContext?.fieldGroups],
  );

  const combinator = props.ruleGroup.combinator ?? "and";
  const hasRules =
    "rules" in props.ruleGroup && props.ruleGroup.rules.length > 0;

  return (
    <>
      <RuleGroupBodyComponents {...bodyProps} />
      {showInlineInput && hasRules && (
        <div className="pt-2 pb-3 @md:pt-1 @md:pb-2">
          <CombinatorSeparator text={combinator} />
        </div>
      )}
      {showInlineInput && (
        <SearchPredicateInput
          className="w-full max-w-2xl"
          inputClassName="max-w-2xl @md:min-w-48"
          name={`hyaway-qb-inline-${props.path.join("-")}`}
          onAdd={handleInlineSelect}
          systemTagSuggestions={
            rootContext?.fieldGroups
              ? buildSystemTagSuggestions(rootContext.fieldGroups)
              : undefined
          }
        />
      )}
    </>
  );
}

function QBRuleGroupHeader(props: RuleGroupProps & UseRuleGroup) {
  const rootContext = getQueryBuilderRootContext(props.context);

  if (props.path.length === 0 && rootContext?.rootBuilderOpen === false) {
    return null;
  }

  return <RuleGroupHeaderComponents {...props} />;
}

function QBRuleGroup(props: RuleGroupProps) {
  const ruleGroup = useRuleGroup(props);
  const {
    schema: {
      controls: {
        ruleGroupBodyElements: RuleGroupBodyElements,
        ruleGroupHeaderElements: RuleGroupHeaderElements,
      },
    },
  } = ruleGroup;
  const addRule = useStopEventPropagation(ruleGroup.addRule);
  const addGroup = useStopEventPropagation(ruleGroup.addGroup);
  const cloneGroup = useStopEventPropagation(ruleGroup.cloneGroup);
  const toggleLockGroup = useStopEventPropagation(ruleGroup.toggleLockGroup);
  const toggleMuteGroup = useStopEventPropagation(ruleGroup.toggleMuteGroup);
  const removeGroup = useStopEventPropagation(ruleGroup.removeGroup);
  const shiftGroupUp = useStopEventPropagation(ruleGroup.shiftGroupUp);
  const shiftGroupDown = useStopEventPropagation(ruleGroup.shiftGroupDown);
  const actions = useMemo(
    () => ({
      addRule,
      addGroup,
      cloneGroup,
      toggleLockGroup,
      toggleMuteGroup,
      removeGroup,
      shiftGroupUp,
      shiftGroupDown,
    }),
    [
      addRule,
      addGroup,
      cloneGroup,
      toggleLockGroup,
      toggleMuteGroup,
      removeGroup,
      shiftGroupUp,
      shiftGroupDown,
    ],
  );

  return (
    <div
      ref={ruleGroup.previewRef}
      title={ruleGroup.accessibleDescription}
      className={ruleGroup.outerClassName}
      data-not={ruleGroup.ruleGroup.not ? "true" : undefined}
      data-dragmonitorid={ruleGroup.dragMonitorId}
      data-dropmonitorid={ruleGroup.dropMonitorId}
      data-rule-group-id={ruleGroup.id}
      data-level={ruleGroup.path.length}
      data-path={JSON.stringify(ruleGroup.path)}
    >
      <div className={ruleGroup.classNames.body}>
        <RuleGroupBodyElements {...ruleGroup} {...actions} />
      </div>
      <div ref={ruleGroup.dropRef} className={ruleGroup.classNames.header}>
        <RuleGroupHeaderElements {...ruleGroup} {...actions} />
      </div>
    </div>
  );
}

// ---------------------------------------------------------------------------
// Main component
// ---------------------------------------------------------------------------

interface SearchQueryBuilderProps {
  onCommit?: () => void;
}

export function SearchQueryBuilder({ onCommit }: SearchQueryBuilderProps) {
  const {
    searchId: entryKey,
    builderOpen: isOpen,
    instantSearch,
    setBuilderOpen,
  } = useSearchPageState();
  const entry = useSearchQueryEntry(entryKey);
  const {
    commitSearchEntry,
    resetSearchEntryToLastCommit,
    resetSearchEntryToEmpty,
    setSearchStagedFileServiceKey,
    setSearchStagedQuery,
    setSearchStagedSort,
  } = useSearchQueriesActions();
  const [pickedSection, setPickedSection] = useState<PickedSearchSection>(null);
  const theme = useActiveTheme();

  const query = useMemo(
    () => normalizeSearchViewingStatsQuery(entry.staged.query),
    [entry.staged.query],
  );
  const sort = entry.staged.sort;
  const fileServiceKey = entry.staged.fileServiceKey;
  const { ratingServices } = useRatingServices();
  const { data: servicesData } = useGetServicesQuery();

  const fileServiceValues = useMemo(() => {
    if (!servicesData) return [];
    return Object.entries(servicesData.services)
      .filter(([, service]) => FILE_SERVICE_TYPES.has(service.type))
      .map(([serviceKey, service]) => ({
        serviceKey,
        name: service.name,
        label: service.name,
      }));
  }, [servicesData]);

  const allFieldGroups = useMemo(() => {
    let groups = fieldGroups;

    if (fileServiceValues.length > 0) {
      groups = groups.map((group) => ({
        ...group,
        options: group.options.map((field) =>
          field.name === "file_service"
            ? { ...field, values: fileServiceValues }
            : field,
        ),
      }));
    }

    if (ratingServices.length > 0) {
      return [...groups, ...buildRatingFieldGroups(ratingServices)];
    }

    return groups;
  }, [ratingServices, fileServiceValues]);
  const systemTagSuggestions = useMemo(
    () => buildSystemTagSuggestions(allFieldGroups),
    [allFieldGroups],
  );

  const handleSortChange = useCallback(
    (value: SortConfig) => {
      setSearchStagedSort(entryKey, value);
    },
    [entryKey, setSearchStagedSort],
  );

  const handleSortAscToggle = useCallback(() => {
    setSearchStagedSort(entryKey, { ...sort, sortAsc: !sort.sortAsc });
  }, [entryKey, setSearchStagedSort, sort]);

  const handleFileServiceChange = useCallback(
    (value: string | null) => {
      setSearchStagedFileServiceKey(entryKey, value);
    },
    [entryKey, setSearchStagedFileServiceKey],
  );

  const rootSearchEntries = useMemo(() => getRootSearchEntries(query), [query]);
  const hydrusSearch = useMemo(
    () =>
      rootSearchEntries.flatMap(({ searchEntry }) =>
        searchEntry ? [searchEntry] : [],
      ),
    [rootSearchEntries],
  );
  const stagedSortLabel = useMemo(() => getSearchSortLabel(sort), [sort]);
  const selectedFileService = useMemo(
    () =>
      fileServiceValues.find(
        (service) => service.serviceKey === fileServiceKey,
      ),
    [fileServiceKey, fileServiceValues],
  );
  const stagedFileServiceLabel = selectedFileService
    ? `File domain: ${selectedFileService.name}`
    : undefined;
  const stagedSortColor = useMemo(
    () => getThemeAdjustedColorFromHex(getSearchSortColorHex(sort), theme),
    [sort, theme],
  );
  const pickedStagedTagStyle = useSelectedTagBadgeStyle();

  const searchDisabled = hydrusSearch.length === 0;
  const selectedRootSectionId =
    pickedSection?.kind === "root" ? pickedSection.id : null;
  const sortSectionPicked = pickedSection?.kind === "sort";
  const fileServiceSectionPicked = pickedSection?.kind === "fileService";
  const builderContentOpen = isOpen || pickedSection !== null;
  const showQueryBuilderContent = isOpen || selectedRootSectionId !== null;

  const handleToggleRootBuilder = useCallback(() => {
    if (isOpen) {
      setBuilderOpen(false);
      setPickedSection(null);
      return;
    }

    setBuilderOpen(true);
  }, [isOpen, setBuilderOpen]);

  const handleRootEntrySelect = useCallback((id: RootSearchSectionId) => {
    setPickedSection((current) =>
      current?.kind === "root" && current.id === id
        ? null
        : { kind: "root", id },
    );
  }, []);

  const handleSortSelect = useCallback(() => {
    setPickedSection((current) =>
      current?.kind === "sort" ? null : { kind: "sort" },
    );
  }, []);

  const handleFileServiceSelect = useCallback(() => {
    setPickedSection((current) =>
      current?.kind === "fileService" ? null : { kind: "fileService" },
    );
  }, []);

  const queryBuilderContext = useMemo<QueryBuilderRootContext>(
    () => ({
      rootBuilderOpen: isOpen,
      selectedRootSectionId,
      fieldGroups: allFieldGroups,
    }),
    [allFieldGroups, isOpen, selectedRootSectionId],
  );

  const queryBuilderControlElements = useMemo(
    () => ({
      fieldSelector: QBFieldSelect,
      operatorSelector: QBOperatorSelect,
      valueEditor: QBValueEditor,
      addRuleAction: QBActionElement,
      removeRuleAction: QBActionElement,
      addGroupAction: QBActionElement,
      removeGroupAction: QBActionElement,
      ruleGroup: QBRuleGroup,
      combinatorSelector: QBCombinatorSelect,
      ruleGroupBodyElements: QBRuleGroupBody,
      ruleGroupHeaderElements: QBRuleGroupHeader,
    }),
    [],
  );
  const queryBuilderClassnames = useMemo(
    () => ({
      ...controlClassnames,
      queryBuilder: cn(
        controlClassnames.queryBuilder,
        !isOpen &&
          selectedRootSectionId &&
          FOCUSED_ROOT_QUERY_BUILDER_CLASSNAME,
      ),
    }),
    [isOpen, selectedRootSectionId],
  );

  const handleQueryChange = useCallback(
    (q: RuleGroupType) => {
      setSearchStagedQuery(entryKey, enforceCombinators(q));
    },
    [entryKey, setSearchStagedQuery],
  );

  const addRootRule = useCallback(
    (context?: AddRuleContext) => {
      const nextRule = handleAddRule(
        {
          id: generateID(),
          field: "tag",
          operator: "=",
          value: "",
        } as RuleType,
        [],
        query,
        context,
      );
      setSearchStagedQuery(
        entryKey,
        enforceCombinators({ ...query, rules: [...query.rules, nextRule] }),
      );
    },
    [entryKey, query, setSearchStagedQuery],
  );

  const handleRootInlineSelect = useCallback(
    (tag: string) => {
      addRootRule({ fieldGroups: allFieldGroups, inlineTag: tag });
    },
    [addRootRule, allFieldGroups],
  );

  const handleAddRootGroup = useCallback(() => {
    const nextGroup = {
      id: generateID(),
      combinator: "or" as const,
      rules: [],
    };
    const nextGroupId = getRootSectionId(nextGroup);

    setSearchStagedQuery(
      entryKey,
      enforceCombinators({
        ...query,
        rules: [...query.rules, nextGroup],
      }),
    );
    setPickedSection({ kind: "root", id: nextGroupId });
  }, [entryKey, query, setSearchStagedQuery]);

  const handleSearch = useCallback(() => {
    commitSearchEntry(entryKey);
    onCommit?.();
  }, [entryKey, commitSearchEntry, onCommit]);

  const handleReset = useCallback(() => {
    resetSearchEntryToLastCommit(entryKey);
  }, [entryKey, resetSearchEntryToLastCommit]);

  const handleClear = useCallback(() => {
    resetSearchEntryToEmpty(entryKey);
  }, [entryKey, resetSearchEntryToEmpty]);

  const isDirty = useSearchDirty(entryKey);

  useEffect(() => {
    if (!instantSearch || !isDirty) return;

    commitSearchEntry(entryKey);
    onCommit?.();
  }, [entryKey, instantSearch, isDirty, commitSearchEntry, onCommit]);

  useEffect(() => {
    if (pickedSection?.kind !== "root") return;
    if (
      rootSearchEntries.some(({ sectionId }) => sectionId === pickedSection.id)
    ) {
      return;
    }

    setPickedSection(null);
  }, [pickedSection, rootSearchEntries]);

  const builderContent = (
    <CollapsibleContent
      className={cn(
        "flex flex-col gap-2.5",
        !isOpen && pickedSection !== null && "pt-1",
        !isOpen && (sortSectionPicked || fileServiceSectionPicked) && "pb-1",
      )}
    >
      {showQueryBuilderContent && (
        <QueryBuilder
          fields={allFieldGroups}
          query={query}
          onQueryChange={handleQueryChange}
          controlClassnames={queryBuilderClassnames}
          suppressStandardClassnames
          showCombinatorsBetweenRules
          parseNumbers
          context={queryBuilderContext}
          onAddRule={handleAddRule}
          onAddGroup={handleAddGroup}
          controlElements={queryBuilderControlElements}
        />
      )}
      {(isOpen || sortSectionPicked) && (
        <SortSection
          sort={sort}
          onSortChange={handleSortChange}
          onSortAscToggle={handleSortAscToggle}
        />
      )}
      {(isOpen || fileServiceSectionPicked) && (
        <FileDomainSection
          value={fileServiceKey}
          services={fileServiceValues}
          onChange={handleFileServiceChange}
        />
      )}
      {!instantSearch && isOpen && (
        <div className="flex flex-col gap-2 pt-0.5">
          <SearchActions
            onSearch={handleSearch}
            onReset={handleReset}
            onClear={handleClear}
            searchDisabled={searchDisabled}
            showReset={isDirty}
          />
        </div>
      )}
    </CollapsibleContent>
  );

  return (
    <Collapsible
      open={builderContentOpen}
      className="flex flex-col gap-2 rounded-lg border-b pb-2"
    >
      <div className="flex min-h-9 flex-wrap items-center justify-between gap-2">
        <InstantSearchSwitch
          className="text-muted-foreground shrink-0 pt-1 pb-2"
          size="default"
        />
        <CollapsibleTrigger
          className={cn(
            "text-muted-foreground hover:bg-muted ms-auto inline-flex cursor-pointer items-center gap-1.5 rounded-lg px-2.5 pt-1 pb-2 text-sm transition-colors",
            "focus-visible:ring-ring/50 outline-none focus-visible:ring-3",
          )}
          onClick={handleToggleRootBuilder}
        >
          {isOpen ? (
            <IconChevronUp className="size-4" />
          ) : (
            <IconChevronDown className="size-4" />
          )}
          {isOpen ? "Hide builder" : "Show builder"}
        </CollapsibleTrigger>
      </div>
      {!isOpen && (
        <CollapsedSearchQueryControls
          entryKey={entryKey}
          fieldGroups={allFieldGroups}
          onInlineSelect={handleRootInlineSelect}
          onSystemSelect={(fieldName) =>
            addRootRule({ fieldGroups: allFieldGroups, inlineTag: fieldName })
          }
          onAddGroup={handleAddRootGroup}
          systemTagSuggestions={systemTagSuggestions}
        />
      )}
      {isOpen && builderContent}
      {!isOpen && (
        <StagedSearchTagList
          entries={rootSearchEntries}
          sort={sort}
          sortLabel={stagedSortLabel}
          sortColor={stagedSortColor}
          fileServiceLabel={stagedFileServiceLabel}
          selectedRootSectionId={selectedRootSectionId}
          sortPicked={sortSectionPicked}
          fileServicePicked={fileServiceSectionPicked}
          pickedStagedTagStyle={pickedStagedTagStyle}
          onRootEntrySelect={handleRootEntrySelect}
          onSortSelect={handleSortSelect}
          onFileServiceSelect={handleFileServiceSelect}
        />
      )}
      {!isOpen && builderContent}
      {!instantSearch && !isOpen && (
        <div className="flex flex-col gap-2 pt-0.5">
          <SearchActions
            onSearch={handleSearch}
            onReset={handleReset}
            onClear={handleClear}
            searchDisabled={searchDisabled}
            showReset={isDirty}
          />
        </div>
      )}
    </Collapsible>
  );
}

function CollapsedSearchQueryControls({
  entryKey,
  fieldGroups: activeFieldGroups,
  onInlineSelect,
  onSystemSelect,
  onAddGroup,
  systemTagSuggestions,
}: {
  entryKey: string;
  fieldGroups: Array<OptionGroup<Field>>;
  onInlineSelect: (tag: string) => void;
  onSystemSelect: (fieldName: string) => void;
  onAddGroup: () => void;
  systemTagSuggestions: Array<SystemTagSuggestion>;
}) {
  return (
    <div className="@container flex flex-wrap items-center gap-2">
      <SearchPredicateInput
        className="w-full basis-full sm:flex-1 sm:basis-0"
        name={`hyaway-qb-collapsed-${entryKey}`}
        onAdd={onInlineSelect}
        systemTagSuggestions={systemTagSuggestions}
      />
      <SystemFieldCombobox
        fieldGroups={activeFieldGroups}
        onSelect={onSystemSelect}
      />
      <AddOrGroupButton onClick={onAddGroup} />
    </div>
  );
}

function StagedSearchTagList({
  entries,
  sort,
  sortLabel,
  sortColor,
  fileServiceLabel,
  selectedRootSectionId,
  sortPicked,
  fileServicePicked,
  pickedStagedTagStyle,
  onRootEntrySelect,
  onSortSelect,
  onFileServiceSelect,
}: {
  entries: Array<StagedSearchEntry>;
  sort: SortConfig;
  sortLabel: string;
  sortColor?: string;
  fileServiceLabel?: string;
  selectedRootSectionId: RootSearchSectionId | null;
  sortPicked: boolean;
  fileServicePicked: boolean;
  pickedStagedTagStyle: ComponentProps<typeof TagBadgeFromString>["style"];
  onRootEntrySelect: (id: RootSearchSectionId) => void;
  onSortSelect: () => void;
  onFileServiceSelect: () => void;
}) {
  const hasTags = entries.length > 0;
  const isNamespaceSort = isNamespaceSortConfig(sort);
  const rovingTriggers = useRovingTagActionTriggers({
    itemCount: entries.length + 1 + (fileServiceLabel ? 1 : 0),
  });

  if (!hasTags && !fileServiceLabel) {
    return (
      <Badge
        variant="outline"
        size="compact-mobile-wrap"
        className="select-none"
      >
        No query yet
      </Badge>
    );
  }

  return (
    <div className="flex flex-wrap gap-1.5 select-none **:select-none max-sm:gap-1">
      {entries.map(({ key, sectionId, entry }, index) => {
        const isPicked = selectedRootSectionId === sectionId;
        const isOrGroup = Array.isArray(entry);
        const stagedTagClassName = cn(isPicked && SELECTED_TAG_BADGE_CLASSNAME);

        return (
          <StagedSearchTagButton
            key={key}
            isPicked={isPicked}
            className={isOrGroup ? STAGED_OR_GROUP_BUTTON_CLASSNAME : undefined}
            onClick={() => onRootEntrySelect(sectionId)}
            rovingProps={rovingTriggers.getButtonProps(index)}
          >
            {isOrGroup ? (
              <OrTagBadge
                tags={entry}
                interactive={false}
                size="compact-mobile-wrap"
                className={
                  isPicked
                    ? PICKED_STAGED_OR_GROUP_BADGE_CLASSNAME
                    : STAGED_OR_GROUP_BADGE_CLASSNAME
                }
                style={isPicked ? pickedStagedTagStyle : undefined}
              />
            ) : (
              <TagBadgeFromString
                displayTag={entry}
                size="compact-mobile-wrap"
                className={stagedTagClassName}
                style={isPicked ? pickedStagedTagStyle : undefined}
              />
            )}
          </StagedSearchTagButton>
        );
      })}
      <StagedSearchTagButton
        isPicked={sortPicked}
        className={
          isNamespaceSort ? STAGED_OR_GROUP_BUTTON_CLASSNAME : undefined
        }
        onClick={onSortSelect}
        rovingProps={rovingTriggers.getButtonProps(entries.length)}
      >
        <SearchSortTag
          label={sortLabel}
          sort={sort}
          color={sortColor}
          size="compact-mobile-wrap"
          selected={sortPicked}
          badgeClassName={
            isNamespaceSort ? STAGED_OR_GROUP_BADGE_CLASSNAME : undefined
          }
        />
      </StagedSearchTagButton>
      {fileServiceLabel && (
        <StagedSearchTagButton
          isPicked={fileServicePicked}
          onClick={onFileServiceSelect}
          rovingProps={rovingTriggers.getButtonProps(entries.length + 1)}
        >
          <TagBadgeFromString
            displayTag={fileServiceLabel}
            size="compact-mobile-wrap"
            className={cn(fileServicePicked && SELECTED_TAG_BADGE_CLASSNAME)}
            style={fileServicePicked ? pickedStagedTagStyle : undefined}
          />
        </StagedSearchTagButton>
      )}
    </div>
  );
}

type FileServiceOption = {
  serviceKey: string;
  name: string;
  label: string;
};

function FileDomainSection({
  value,
  services,
  onChange,
}: {
  value: string | null;
  services: Array<FileServiceOption>;
  onChange: (value: string | null) => void;
}) {
  const selectValue = value ?? "__all__";
  const selectedLabel =
    services.find((service) => service.serviceKey === value)?.label ??
    "(default)";

  return (
    <div className="@container flex max-w-2xl flex-wrap items-center gap-2">
      <span className="text-muted-foreground shrink-0 text-sm font-medium">
        File domain
      </span>
      <div className="flex min-w-full flex-1 flex-wrap items-center gap-2 @sm:min-w-0">
        <Select
          value={selectValue}
          onValueChange={(nextValue) =>
            onChange(nextValue === "__all__" ? null : nextValue)
          }
        >
          <SelectTrigger
            aria-label="File domain"
            className="min-w-40 flex-1 basis-40 rounded-lg"
          >
            <span className="truncate">{selectedLabel}</span>
          </SelectTrigger>
          <SelectContent
            align="start"
            className="max-h-(--search-builder-select-max-height)"
            style={SEARCH_BUILDER_SELECT_CONTENT_STYLE}
          >
            <SelectGroup>
              <SelectItem value="__all__">(default)</SelectItem>
              {services.map((service) => (
                <SelectItem key={service.serviceKey} value={service.serviceKey}>
                  {service.label}
                </SelectItem>
              ))}
            </SelectGroup>
          </SelectContent>
        </Select>
      </div>
    </div>
  );
}

function StagedSearchTagButton({
  children,
  className,
  isPicked = false,
  onClick,
  rovingProps,
}: {
  children: ReactNode;
  className?: string;
  isPicked?: boolean;
  onClick: () => void;
  rovingProps?: RovingTagButtonProps;
}) {
  const focusStyle = useSelectedTagBadgeStyle("--selected-tag-overlay");
  const hasFocusContainer = className !== undefined;

  return (
    <button
      type="button"
      aria-pressed={isPicked}
      style={focusStyle}
      className={cn(
        className ?? STAGED_TAG_BUTTON_CLASSNAME,
        !hasFocusContainer && SELECTED_TAG_BADGE_TRIGGER_CLASSNAME,
        "**:cursor-pointer",
      )}
      onClick={onClick}
      {...rovingProps}
    >
      {children}
    </button>
  );
}
