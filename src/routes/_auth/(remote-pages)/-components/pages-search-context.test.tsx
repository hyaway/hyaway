// Copyright 2026 hyAway contributors
// SPDX-License-Identifier: Apache-2.0
// @vitest-environment jsdom

import { Suspense } from "react";
import {
  act,
  cleanup,
  fireEvent,
  render,
  screen,
} from "@testing-library/react";
import { afterEach, expect, test } from "vitest";
import {
  PagesSearchProvider,
  useDeferredPagesSearch,
} from "./pages-search-context";
import { PagesSearchInput } from "./pages-search-input";

afterEach(cleanup);

function SearchResults({
  waitForQuery,
}: {
  waitForQuery?: (query: string) => void;
}) {
  const query = useDeferredPagesSearch();
  waitForQuery?.(query);

  return (
    <>
      <output aria-label="Grid query">{query}</output>
      <output aria-label="Tree query">{query}</output>
    </>
  );
}

function SearchContent({
  waitForQuery,
}: {
  waitForQuery?: (query: string) => void;
}) {
  return (
    <>
      <PagesSearchInput />
      <PagesSearchInput variant="sidebar" />
      <Suspense fallback={<p>Loading results</p>}>
        <SearchResults waitForQuery={waitForQuery} />
      </Suspense>
    </>
  );
}

test("keeps both inputs immediate while deferred results are pending", async () => {
  const pending = Promise.withResolvers<void>();
  let ready = false;
  const waitForQuery = (query: string) => {
    if (query === "new" && !ready) throw pending.promise;
  };
  render(
    <PagesSearchProvider initialQuery="old">
      <SearchContent waitForQuery={waitForQuery} />
    </PagesSearchProvider>,
  );

  const [pageInput, sidebarInput] = screen.getAllByRole("textbox");
  fireEvent.change(pageInput, { target: { value: "  new  " } });

  expect(pageInput).toHaveProperty("value", "  new  ");
  expect(sidebarInput).toHaveProperty("value", "  new  ");
  expect(screen.getByLabelText("Grid query").textContent).toBe("old");
  expect(screen.getByLabelText("Tree query").textContent).toBe("old");
  expect(screen.queryByText("Loading results")).toBeNull();

  await act(async () => {
    ready = true;
    pending.resolve();
    await pending.promise;
  });

  expect(screen.getByLabelText("Grid query").textContent).toBe("new");
  expect(screen.getByLabelText("Tree query").textContent).toBe("new");

  fireEvent.click(
    screen.getAllByRole("button", { name: "Clear pages search" })[1],
  );
  expect(pageInput).toHaveProperty("value", "");
  expect(sidebarInput).toHaveProperty("value", "");
  expect(document.activeElement).toBe(sidebarInput);
  expect(screen.getByLabelText("Grid query").textContent).toBe("");
  expect(screen.getByLabelText("Tree query").textContent).toBe("");
});

test("supersedes pending results with the latest query", async () => {
  const pending = Promise.withResolvers<void>();
  let ready = false;
  const waitForQuery = (query: string) => {
    if (query === "pending" && !ready) throw pending.promise;
  };
  render(
    <PagesSearchProvider initialQuery="old">
      <SearchContent waitForQuery={waitForQuery} />
    </PagesSearchProvider>,
  );

  const [pageInput, sidebarInput] = screen.getAllByRole("textbox");
  fireEvent.change(pageInput, { target: { value: "pending" } });
  expect(screen.getByLabelText("Grid query").textContent).toBe("old");

  fireEvent.change(sidebarInput, { target: { value: "latest" } });
  expect(pageInput).toHaveProperty("value", "latest");
  expect(screen.getByLabelText("Grid query").textContent).toBe("latest");
  expect(screen.getByLabelText("Tree query").textContent).toBe("latest");

  await act(async () => {
    ready = true;
    pending.resolve();
    await pending.promise;
  });

  expect(screen.getByLabelText("Grid query").textContent).toBe("latest");
  expect(screen.getByLabelText("Tree query").textContent).toBe("latest");
});

test("preserves the query when the URL seed is removed and accepts a new seed", () => {
  const { rerender } = render(
    <PagesSearchProvider initialQuery="  seeded  ">
      <SearchContent />
    </PagesSearchProvider>,
  );
  expect(screen.getByLabelText("Grid query").textContent).toBe("seeded");
  expect(screen.getByLabelText("Tree query").textContent).toBe("seeded");

  rerender(
    <PagesSearchProvider>
      <SearchContent />
    </PagesSearchProvider>,
  );
  for (const input of screen.getAllByRole("textbox")) {
    expect(input).toHaveProperty("value", "  seeded  ");
  }
  expect(screen.getByLabelText("Grid query").textContent).toBe("seeded");

  rerender(
    <PagesSearchProvider initialQuery="replacement">
      <SearchContent />
    </PagesSearchProvider>,
  );
  for (const input of screen.getAllByRole("textbox")) {
    expect(input).toHaveProperty("value", "replacement");
  }
  expect(screen.getByLabelText("Grid query").textContent).toBe("replacement");
  expect(screen.getByLabelText("Tree query").textContent).toBe("replacement");
});
