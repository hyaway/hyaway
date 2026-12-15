// Copyright 2026 hyAway contributors
// SPDX-License-Identifier: Apache-2.0

import { useNavigate } from "@tanstack/react-router";
import { IconSearch, IconX } from "@tabler/icons-react";
import { Command as CommandPrimitive } from "cmdk";
import { useCallback, useMemo, useRef, useState } from "react";
import {
  Command,
  CommandEmpty,
  CommandGroup,
  CommandItem,
  CommandList,
} from "@/components/ui-primitives/command";
import {
  InputGroup,
  InputGroupAddon,
  InputGroupButton,
} from "@/components/ui-primitives/input-group";
import { cn } from "@/lib/utils";
import { filterSettingsEntries } from "./settings-nav-config";
import type { SettingsSearchEntry } from "./settings-nav-config";

export function SettingsSearch({ className }: { className?: string }) {
  const navigate = useNavigate();
  const [query, setQuery] = useState("");
  const [isOpen, setIsOpen] = useState(false);
  const containerRef = useRef<HTMLDivElement>(null);
  const inputRef = useRef<HTMLInputElement>(null);

  const groupedResults = useMemo(() => {
    const groups = new Map<string, Array<SettingsSearchEntry>>();
    for (const entry of filterSettingsEntries(query)) {
      const existing = groups.get(entry.category);
      if (existing) {
        existing.push(entry);
      } else {
        groups.set(entry.category, [entry]);
      }
    }
    return Array.from(groups.entries());
  }, [query]);
  const showResults = isOpen && query.trim().length > 0;

  const handleSelect = useCallback(
    (entry: SettingsSearchEntry) => {
      setQuery("");
      setIsOpen(false);
      inputRef.current?.blur();

      void navigate({
        to: entry.to,
        hash: entry.id,
      }).then(() => {
        requestAnimationFrame(() => {
          const target = document.getElementById(entry.id);
          target?.scrollIntoView({ behavior: "smooth", block: "start" });
        });
      });
    },
    [navigate],
  );

  return (
    <div
      ref={containerRef}
      className={cn("relative", className)}
      onBlur={(event) => {
        if (!containerRef.current?.contains(event.relatedTarget)) {
          setIsOpen(false);
        }
      }}
    >
      <Command
        shouldFilter={false}
        className="overflow-visible rounded-none bg-transparent p-0"
      >
        <InputGroup>
          <InputGroupAddon align="inline-start">
            <IconSearch className="size-4" aria-hidden="true" />
          </InputGroupAddon>
          <CommandPrimitive.Input
            ref={inputRef}
            data-slot="command-input"
            aria-label="Find a setting"
            placeholder="Find a setting…"
            autoComplete="off"
            autoCorrect="off"
            spellCheck={false}
            value={query}
            onFocus={() => setIsOpen(true)}
            onValueChange={(value) => {
              setQuery(value);
              setIsOpen(true);
            }}
            onKeyDown={(event) => {
              if (event.key === "Escape") {
                event.preventDefault();
                setIsOpen(false);
                inputRef.current?.blur();
              }
            }}
            className="placeholder:text-muted-foreground h-9 w-full min-w-0 bg-transparent px-3 py-1 text-base outline-none md:text-sm"
          />
          {query.length > 0 && (
            <InputGroupAddon align="inline-end">
              <InputGroupButton
                size="icon-xs"
                variant="ghost"
                aria-label="Clear search"
                onClick={() => {
                  setQuery("");
                  inputRef.current?.focus();
                }}
              >
                <IconX className="size-4" />
              </InputGroupButton>
            </InputGroupAddon>
          )}
        </InputGroup>

        {showResults && (
          <CommandList className="bg-popover text-popover-foreground border-border absolute inset-x-0 top-full z-50 mt-2 rounded-2xl border p-1 shadow-lg">
            {groupedResults.length === 0 ? (
              <CommandEmpty className="text-muted-foreground py-4">
                No settings match "{query.trim()}"
              </CommandEmpty>
            ) : (
              groupedResults.map(([category, entries]) => (
                <CommandGroup
                  key={category}
                  heading={category}
                  className="not-first:border-border/50 p-0.5 not-first:mt-1 not-first:border-t not-first:pt-1 **:[[cmdk-group-heading]]:text-foreground/75 **:[[cmdk-group-heading]]:px-2.5 **:[[cmdk-group-heading]]:py-1 **:[[cmdk-group-heading]]:text-xs **:[[cmdk-group-heading]]:font-semibold"
                >
                  {entries.map((entry) => (
                    <CommandItem
                      key={entry.id}
                      value={entry.id}
                      onSelect={() => handleSelect(entry)}
                      className="flex-col items-start gap-0 px-2.5 py-1.5 [&>svg:last-child]:hidden"
                    >
                      <span className="font-medium">{entry.title}</span>
                      <span className="text-muted-foreground text-xs leading-tight">
                        {entry.description}
                      </span>
                    </CommandItem>
                  ))}
                </CommandGroup>
              ))
            )}
          </CommandList>
        )}
      </Command>
    </div>
  );
}
