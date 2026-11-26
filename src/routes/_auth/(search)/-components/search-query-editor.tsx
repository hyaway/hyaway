// Copyright 2026 hyAway contributors
// SPDX-License-Identifier: Apache-2.0

import { useCallback, useMemo } from "react";
import {
  QueryBuilder,
  RuleGroupBodyComponents,
  RuleGroupHeaderComponents,
  useRuleGroup,
  useStopEventPropagation,
} from "react-querybuilder";
import { cn } from "@/lib/utils";
import { buildSystemTagSuggestions } from "../-lib/query-builder-fields";
import {
  getFocusedRootBodyProps,
  getQueryBuilderRootContext,
  handleAddGroup,
  handleAddRule,
} from "../-lib/system-predicate-builder-helpers";
import {
  CombinatorSeparator,
  QBActionElement,
  QBCombinatorSelect,
  QBFieldSelect,
  QBOperatorSelect,
  QBValueEditor,
  controlClassnames,
} from "./query-builder-controls";
import { SearchPredicateInput } from "./search-predicate-input";
import type { QueryBuilderRootContext } from "../-lib/system-predicate-builder-helpers";
import type {
  Field,
  OptionGroup,
  RuleGroupProps,
  RuleGroupType,
  UseRuleGroup,
} from "react-querybuilder";

const FOCUSED_ROOT_QUERY_BUILDER_CLASSNAME = cn(
  "*:data-[level='0']:border-0",
  "*:data-[level='0']:bg-transparent",
  "*:data-[level='0']:p-0",
);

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
  if (props.path.length === 0 && rootContext?.rootBuilderOpen === false)
    return null;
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

const controlElements = {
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
};

export function SearchQueryEditor({
  fields,
  query,
  onQueryChange,
  context,
}: {
  fields: Array<OptionGroup<Field>>;
  query: RuleGroupType;
  onQueryChange: (query: RuleGroupType) => void;
  context: QueryBuilderRootContext;
}) {
  const classnames = useMemo(
    () => ({
      ...controlClassnames,
      queryBuilder: cn(
        controlClassnames.queryBuilder,
        !context.rootBuilderOpen &&
          context.selectedRootSectionId &&
          FOCUSED_ROOT_QUERY_BUILDER_CLASSNAME,
      ),
    }),
    [context.rootBuilderOpen, context.selectedRootSectionId],
  );
  return (
    <QueryBuilder
      fields={fields}
      query={query}
      onQueryChange={onQueryChange}
      controlClassnames={classnames}
      suppressStandardClassnames
      showCombinatorsBetweenRules
      parseNumbers
      context={context}
      onAddRule={handleAddRule}
      onAddGroup={handleAddGroup}
      controlElements={controlElements}
    />
  );
}
