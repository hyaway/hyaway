// Copyright 2026 hyAway contributors
// SPDX-License-Identifier: Apache-2.0

import {
  createContext,
  useContext,
  useDeferredValue,
  useEffect,
  useMemo,
  useState,
} from "react";

interface PagesSearchContextValue {
  query: string;
  setQuery: (value: string) => void;
}

const PagesSearchContext = createContext<PagesSearchContextValue | null>(null);
const DeferredPagesSearchContext = createContext<string | null>(null);

export function PagesSearchProvider({
  children,
  initialQuery,
}: {
  children: React.ReactNode;
  initialQuery?: string;
}) {
  const [query, setQuery] = useState(initialQuery ?? "");
  const deferredQuery = useDeferredValue(query.trim());

  useEffect(() => {
    if (initialQuery !== undefined) {
      setQuery(initialQuery);
    }
  }, [initialQuery]);

  const value = useMemo(() => ({ query, setQuery }), [query]);

  return (
    <PagesSearchContext.Provider value={value}>
      <DeferredPagesSearchContext.Provider value={deferredQuery}>
        {children}
      </DeferredPagesSearchContext.Provider>
    </PagesSearchContext.Provider>
  );
}

export function usePagesSearch() {
  const context = useContext(PagesSearchContext);
  if (!context) {
    throw new Error("usePagesSearch must be used within PagesSearchProvider");
  }
  return context;
}

export function useDeferredPagesSearch() {
  const query = useContext(DeferredPagesSearchContext);
  if (query === null) {
    throw new Error(
      "useDeferredPagesSearch must be used within PagesSearchProvider",
    );
  }
  return query;
}
