// Copyright 2026 hyAway contributors
// SPDX-License-Identifier: Apache-2.0

import { IconSearch } from "@tabler/icons-react";
import { useCallback, useRef } from "react";
import { TagAutocompleteInput } from "@/components/tag/tag-autocomplete-input";
import { Button } from "@/components/ui-primitives/button";

export function QuickTagSearch({
  onSearch,
}: {
  onSearch: (tag: string) => void;
}) {
  const inputRef = useRef<string>("");

  const handleSubmit = useCallback(
    (e: React.SubmitEvent<HTMLFormElement>) => {
      e.preventDefault();
      onSearch(inputRef.current);
    },
    [onSearch],
  );

  return (
    <form onSubmit={handleSubmit} className="flex w-full gap-2">
      <TagAutocompleteInput
        className="relative min-w-0 flex-1"
        inputClassName="h-11"
        placeholder="Search tags…"
        ariaLabel="Search tags"
        name="hyaway-quick-tag-search"
        onChange={(val) => {
          inputRef.current = val;
        }}
        onSelect={onSearch}
      />
      <Button
        type="submit"
        size="default"
        aria-label="Search"
        className="size-11 shrink-0 sm:w-auto"
      >
        <IconSearch data-icon="inline-start" className="size-5" />
        <span className="hidden sm:inline">Search</span>
      </Button>
    </form>
  );
}
