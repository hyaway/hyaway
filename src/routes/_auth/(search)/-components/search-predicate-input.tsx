// Copyright 2026 hyAway contributors
// SPDX-License-Identifier: Apache-2.0

import { TagAutocompleteInput } from "@/components/tag/tag-autocomplete-input";
import { cn } from "@/lib/utils";
import type { SystemTagSuggestion } from "../-lib/query-builder-fields";

export function SearchPredicateInput({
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
