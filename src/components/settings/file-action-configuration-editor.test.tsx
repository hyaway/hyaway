// Copyright 2026 hyAway contributors
// SPDX-License-Identifier: Apache-2.0
// @vitest-environment jsdom

import { useState } from "react";
import {
  act,
  cleanup,
  fireEvent,
  render,
  renderHook,
  screen,
  waitFor,
  within,
} from "@testing-library/react";
import { afterEach, beforeEach, expect, test, vi } from "vitest";
import { ServiceType } from "@/integrations/hydrus-api/models";
import {
  getReviewSwipeBinding,
  useReviewSettingsActions,
} from "@/stores/review-settings-store";
import {
  FileRatingActionEditor,
  FileSimilarSearchActionEditor,
  FileTagActionEditor,
  FileTagSearchActionEditor,
} from "./file-action-configuration-editor";
import { FileActionPicker } from "./file-action-picker";
import { SwipeBindingsConfig } from "./swipe-bindings/swipe-bindings-config";
import type {
  QuickRatingAction,
  QuickRatingMenuAction,
  QuickSimilaritySearchAction,
  QuickTagAction,
  QuickTagSearchAction,
} from "@/lib/quick-actions";
import type { GetClientOptionsResponse } from "@/integrations/hydrus-api/models";
import type * as ServicesQueries from "@/integrations/hydrus-api/queries/services";

const mocks = vi.hoisted(() => ({
  clean: vi.fn(),
  readOnly: new Set<string>(),
  starLimit: 5,
  servicesAvailable: true,
  namespaceError: false,
  clientOptions: {
    version: 85,
    hydrus_version: 650,
    old_options: {
      namespace_colours: {
        "": [0, 0, 0],
        null: [0, 0, 0],
        series: [0, 0, 0],
        creator: [0, 0, 0],
      },
    },
    options: {
      default_namespace_sorts: [
        {
          sort_metatype: "namespaces",
          namespaces: ["creator", "character"],
          sort_order: 0,
        },
      ],
    },
  } satisfies GetClientOptionsResponse,
  tagDomains: [
    ["other", "Other tags"],
    ["tags", "My tags"],
  ] as Array<[string, string]>,
}));
vi.mock("@/stores/theme-store", () => ({ useActiveTheme: () => "light" }));
vi.mock("@/integrations/hydrus-api/queries/options", () => ({
  useNamespaceColors: () => ({
    creator: "rgb(100, 150, 200)",
    null: "rgb(120, 130, 140)",
  }),
  useGetClientOptionsQuery: (
    select: (response: GetClientOptionsResponse) => Array<string>,
  ) => ({
    data: mocks.namespaceError ? undefined : select(mocks.clientOptions),
    isLoading: false,
    isError: mocks.namespaceError,
  }),
}));
vi.mock("@/integrations/hydrus-api/queries/permissions", () => ({
  usePermissions: () => ({ isFetched: true, hasPermission: () => true }),
}));
vi.mock("@/stores/ratings-settings-store", () => ({
  useReadOnlyRatingServiceKeys: () => mocks.readOnly,
}));
vi.mock("@/integrations/hydrus-api/queries/service-rating-svg", () => ({
  useServiceRatingSvgQuery: () => ({ data: undefined }),
  usePrefetchServiceRatingSvgs: () => vi.fn(),
}));
vi.mock("@/integrations/hydrus-api/queries/services", async (original) => {
  const actual = await original<typeof ServicesQueries>();
  return {
    ...actual,
    useGetServicesQuery: () => ({
      data: mocks.servicesAvailable
        ? {
            services: {
              likes: {
                name: "Favourites",
                type: ServiceType.RATING_LIKE,
                type_pretty: "like",
                star_shape: "heart",
              },
              stars: {
                name: "Quality",
                type: ServiceType.RATING_NUMERICAL,
                type_pretty: "numerical",
                star_shape: "fat star",
                min_stars: 0,
                max_stars: mocks.starLimit,
              },
              counter: {
                name: "Count",
                type: ServiceType.RATING_INC_DEC,
                type_pretty: "counter",
                star_shape: "incDecServiceIcon",
              },
              tags: {
                name: "My tags",
                type: ServiceType.LOCAL_TAG_DOMAIN,
                type_pretty: "tags",
              },
            },
          }
        : undefined,
      isLoading: false,
      isError: false,
    }),
    useLocalTagServices: () => ({
      localTagServices: mocks.servicesAvailable
        ? mocks.tagDomains.map(([key, name]) => [key, { name }])
        : [],
      localTagServicesByKey: new Map(
        mocks.servicesAvailable
          ? mocks.tagDomains.map(([key, name]) => [key, { name }])
          : [],
      ),
      isError: false,
    }),
  };
});
vi.mock("@/integrations/hydrus-api/queries/tags", () => ({
  useCleanTagsMutation: () => ({ mutateAsync: mocks.clean, isPending: false }),
}));
vi.mock("@/components/tag/tag-autocomplete-input", () => ({
  TagAutocompleteInput: ({
    value,
    onChange,
    onSubmit,
    ariaLabel,
    autoFocus,
    errorId,
  }: {
    value: string;
    onChange: (value: string) => void;
    onSubmit: (value: string) => Promise<void>;
    ariaLabel: string;
    autoFocus?: boolean;
    errorId?: string;
  }) => (
    <input
      aria-label={ariaLabel}
      autoFocus={autoFocus}
      aria-describedby={errorId}
      value={value}
      onChange={(event) => onChange(event.target.value)}
      onKeyDown={(event) => {
        if (event.key === "Enter") void onSubmit(value);
      }}
    />
  ),
}));
vi.mock("@/components/tag/tag-badge", () => ({
  TagBadgeFromString: ({ displayTag }: { displayTag: string }) => (
    <span>{displayTag}</span>
  ),
}));

beforeEach(() => {
  vi.stubGlobal(
    "ResizeObserver",
    class {
      observe() {}
      unobserve() {}
      disconnect() {}
    },
  );
  HTMLElement.prototype.scrollIntoView = vi.fn();
  mocks.starLimit = 5;
  mocks.servicesAvailable = true;
  mocks.namespaceError = false;
  mocks.tagDomains = [
    ["other", "Other tags"],
    ["tags", "My tags"],
  ];
  mocks.readOnly.clear();
  mocks.clean.mockResolvedValue({ tags: ["reviewed"] });
});
afterEach(() => {
  cleanup();
  vi.clearAllMocks();
  vi.restoreAllMocks();
  vi.unstubAllGlobals();
});

function RatingHarness({
  initial = { type: "rating" },
}: {
  initial?: QuickRatingAction | QuickRatingMenuAction;
}) {
  const [action, setAction] = useState(initial);
  return (
    <>
      <FileRatingActionEditor action={action} onChange={setAction} />
      <output>{JSON.stringify(action)}</output>
    </>
  );
}
function TagHarness({
  initial = { type: "tag" },
}: {
  initial?: QuickTagAction;
}) {
  const [action, setAction] = useState<QuickTagAction>(initial);
  return (
    <>
      <FileTagActionEditor action={action} onChange={setAction} />
      <output>{JSON.stringify(action)}</output>
    </>
  );
}
function saved() {
  const output = document.querySelector("output");
  if (!output?.textContent) throw new Error("Saved action output is missing");
  return JSON.parse(output.textContent);
}

function SearchHarness() {
  const [action, setAction] = useState<QuickTagSearchAction>({
    type: "tagSearch",
    namespace: "creator",
    combinator: "or",
  });
  return (
    <>
      <FileTagSearchActionEditor action={action} onChange={setAction} />
      <output>{JSON.stringify(action)}</output>
    </>
  );
}

function SimilarSearchHarness({
  initial = { type: "similarSearch", distance: 4 },
}: {
  initial?: QuickSimilaritySearchAction;
}) {
  const [action, setAction] = useState(initial);
  return (
    <>
      <FileSimilarSearchActionEditor action={action} onChange={setAction} />
      <output>{JSON.stringify(action)}</output>
    </>
  );
}

test("offers Hydrus similarity presets and defaults to similar", async () => {
  render(<SimilarSearchHarness initial={{ type: "similarSearch" }} />);
  const selector = screen.getByRole("combobox", { name: "Search distance" });
  expect((selector as HTMLInputElement).value).toBe("4");
  fireEvent.focus(selector);
  for (const label of [
    "Exact match (0)",
    "Very similar (2)",
    "Similar (4)",
    "Speculative (8)",
  ]) {
    expect(await screen.findByRole("option", { name: label })).toBeTruthy();
  }
  const exact = screen.getByRole("option", { name: "Exact match (0)" });
  fireEvent.pointerDown(exact, { pointerType: "mouse", button: 0 });
  fireEvent.click(exact);
  expect(saved()).toEqual({ type: "similarSearch", distance: 0 });
});

test("allows a custom similarity distance", () => {
  render(<SimilarSearchHarness />);
  const input = screen.getByRole("combobox", {
    name: "Search distance",
  });
  expect((input as HTMLInputElement).value).toBe("4");
  fireEvent.change(input, { target: { value: "6" } });
  expect(saved().distance).toBe(4);
  fireEvent.blur(input);
  expect(saved().distance).toBe(6);
});

test("reports invalid custom distances without saving them", () => {
  render(<SimilarSearchHarness />);
  const input = screen.getByRole("combobox", { name: "Search distance" });
  fireEvent.change(input, { target: { value: "-1" } });
  fireEvent.blur(input);
  expect(saved().distance).toBe(4);
  expect(screen.getByRole("alert").textContent).toContain("whole number");
});

test("chooses a namespace from colors and sort presets, excluding special color keys and duplicates", async () => {
  render(<SearchHarness />);
  const input = screen.getByRole<HTMLInputElement>("combobox", {
    name: "Namespace",
  });
  expect(input.style.getPropertyValue("--badge-overlay")).toBe(
    "rgb(100, 150, 200)",
  );
  fireEvent.focus(input);
  fireEvent.change(input, { target: { value: "" } });
  expect(
    (await screen.findAllByRole("option")).map((option) =>
      option.textContent.trim(),
    ),
  ).toEqual(["character", "creator", "series"]);
  expect(
    screen.getByRole("option", { name: "creator" }).querySelector("span")?.style
      .color,
  ).toBe("rgb(100, 150, 200)");
  fireEvent.click(screen.getByRole("option", { name: "character" }));
  await waitFor(() => expect(screen.queryByRole("listbox")).toBeNull());
  expect(saved()).toEqual({
    type: "tagSearch",
    namespace: "character",
    combinator: "or",
  });
  expect(input.style.getPropertyValue("--badge-overlay")).toBe(
    "rgb(120, 130, 140)",
  );
  fireEvent.click(screen.getByRole("button", { name: "All (AND)" }));
  expect(saved().combinator).toBe("and");
  const openSearch = screen.getByRole("switch", {
    name: "Open search",
  });
  expect(openSearch.getAttribute("aria-checked")).toBe("true");
  fireEvent.click(openSearch);
  expect(saved().openSearch).toBe(false);
  fireEvent.click(openSearch);
  expect(saved().openSearch).toBe(true);
});

test("filters namespaces and allows custom entry when client options are unavailable", async () => {
  render(<SearchHarness />);
  const input = screen.getByRole("combobox", { name: "Namespace" });
  fireEvent.focus(input);
  fireEvent.change(input, {
    target: { value: "ser" },
  });

  expect(screen.getAllByRole("option")[1].textContent).toBe("series");
  expect(screen.getByRole("option", { name: "creator" })).toBeTruthy();
  fireEvent.click(screen.getByRole("option", { name: "series" }));
  await waitFor(() => expect(screen.queryByRole("listbox")).toBeNull());
  mocks.namespaceError = true;
  fireEvent.focus(input);
  fireEvent.change(input, {
    target: { value: " Custom " },
  });
  fireEvent.click(screen.getByRole("option", { name: /custom/ }));
  expect(saved()).toEqual({
    type: "tagSearch",
    namespace: "custom",
    combinator: "or",
  });
});

test("allows a new search-by-namespace action to start without a namespace", () => {
  const onChange = vi.fn();
  render(
    <FileActionPicker
      id="quick-action-test"
      mode="quick"
      label="Quick action"
      action={null}
      onChange={onChange}
    />,
  );
  fireEvent.click(screen.getByRole("button", { name: "Quick action" }));
  fireEvent.click(screen.getByText("Ratings & tags"));
  const option = screen.getByRole("menuitemradio", {
    name: "Search by namespace",
  });
  expect(option.querySelector(".tabler-icon-list-search")).not.toBeNull();
  fireEvent.click(option);
  expect(onChange).toHaveBeenCalledExactlyOnceWith({
    type: "tagSearch",
    combinator: "or",
  });
});

test("defaults new find-similar actions to the similar preset", () => {
  const onChange = vi.fn();
  render(
    <FileActionPicker
      id="quick-action-similar-test"
      mode="quick"
      label="Quick action"
      action={null}
      onChange={onChange}
    />,
  );
  fireEvent.click(screen.getByRole("button", { name: "Quick action" }));
  fireEvent.click(screen.getByText("Ratings & tags"));
  const option = screen.getByRole("menuitemradio", {
    name: "Find similar files",
  });
  expect(option.querySelector(".tabler-icon-photo-search")).not.toBeNull();
  fireEvent.click(option);
  expect(onChange).toHaveBeenCalledExactlyOnceWith({
    type: "similarSearch",
    distance: 4,
  });
});

test("accepts a pasted full tag by selecting its namespace", async () => {
  render(<SearchHarness />);
  const input = screen.getByRole("combobox", { name: "Namespace" });
  fireEvent.change(input, {
    target: { value: "series:some tag" },
  });
  expect(saved().namespace).toBe("creator");
  fireEvent.click(await screen.findByRole("option", { name: "series" }));
  await waitFor(() => expect(screen.queryByRole("listbox")).toBeNull());
  expect(saved().namespace).toBe("series");
  expect(input.getAttribute("value")).toBe("series");
});

async function selectService(name: string) {
  const option = await screen.findByRole("option", { name });
  fireEvent.pointerDown(option, { pointerType: "mouse", button: 0 });
  fireEvent.click(option);
  await waitFor(() => expect(screen.queryByRole("listbox")).toBeNull());
}

test("Undo ignores pending validation but restores the draft when switching back", async () => {
  const cleaning = Promise.withResolvers<{ tags: Array<string> }>();
  mocks.clean.mockReturnValueOnce(cleaning.promise);
  render(<SwipeBindingsConfig />);
  const up = within(screen.getByRole("region", { name: "Swipe Up" }));
  fireEvent.click(up.getByRole("button", { name: "Tag action" }));
  const input = up.getByRole("textbox", { name: "Tag 1 on My tags" });
  expect(document.activeElement).toBe(input);
  fireEvent.change(input, { target: { value: "reviewed" } });
  fireEvent.keyDown(input, { key: "Enter" });
  expect(mocks.clean).toHaveBeenCalledWith(["reviewed"]);
  fireEvent.click(up.getByRole("button", { name: "Undo" }));
  expect(screen.queryByRole("dialog")).toBeNull();
  await act(async () => {
    cleaning.resolve({ tags: ["late result"] });
    await cleaning.promise;
  });
  expect(up.getByText(/Reverts the previous review decision/)).toBeTruthy();
  expect(up.queryByRole("textbox")).toBeNull();
  expect(getReviewSwipeBinding("up").secondaryActions).toBeUndefined();
  fireEvent.click(up.getByRole("button", { name: "Archive" }));
  expect(up.getByDisplayValue("reviewed")).toBeTruthy();
  fireEvent.click(up.getByRole("button", { name: "Reset Swipe Up" }));
});

test("resetting a profile discards remembered actions even when the default is Undo", () => {
  const { result } = renderHook(useReviewSettingsActions);
  render(<SwipeBindingsConfig />);
  const down = within(screen.getByRole("region", { name: "Swipe Down" }));
  fireEvent.click(down.getByRole("button", { name: "Skip" }));
  fireEvent.click(down.getByRole("button", { name: "Tag action" }));
  fireEvent.click(down.getByRole("button", { name: "Undo" }));
  act(() => result.current.resetBindings());
  fireEvent.click(down.getByRole("button", { name: "Skip" }));
  expect(down.queryByRole("textbox")).toBeNull();
  act(() => result.current.resetBindings());
});

test("locks all swipe controls while a queue is active", () => {
  render(<SwipeBindingsConfig disabled />);
  expect(
    screen.getByRole("region", { name: "Swipe Up" }).closest("[inert]"),
  ).toBeTruthy();
});

test("opens a new rating picker and returns focus to the selected service", async () => {
  render(<SwipeBindingsConfig />);
  const up = within(screen.getByRole("region", { name: "Swipe Up" }));
  const add = up.getByRole("button", { name: "Rating action" });
  add.focus();
  fireEvent.click(add);
  await selectService("Favourites");
  const selector = up.getByRole("combobox", { name: "Rating service 1" });
  await waitFor(() => expect(document.activeElement).toBe(selector));
  fireEvent.click(
    up.getByRole("button", { name: "Remove rating action 1: Favourites" }),
  );
  await waitFor(() => expect(document.activeElement).toBe(add));
});

test("defaults to Like and closes the service picker on selection and reselection without an empty choice", async () => {
  render(<RatingHarness />);
  expect(
    screen.queryByRole("button", { name: "Remove rating action" }),
  ).toBeNull();
  expect(saved()).toEqual({
    type: "rating",
    operation: { type: "set", serviceKey: "likes", value: true },
  });
  expect(screen.queryByRole("button", { name: "Clear rating" })).toBeNull();
  const selector = screen.getByRole("combobox", { name: "Rating service" });
  fireEvent.click(selector);
  expect(await screen.findByRole("listbox")).toBeTruthy();
  expect(screen.queryByRole("option", { name: "None" })).toBeNull();
  await selectService("Favourites");
  fireEvent.click(selector);
  await selectService("Quality");
  expect(saved().operation).toEqual({ type: "set", serviceKey: "stars" });
  fireEvent.click(selector);
  await selectService("Count");
  expect(saved().operation).toEqual({
    type: "adjust",
    serviceKey: "counter",
    delta: 1,
  });
});

test.each([
  ["likes", { type: "set", serviceKey: "likes", value: true }],
  ["stars", { type: "set", serviceKey: "stars" }],
  ["counter", { type: "adjust", serviceKey: "counter", delta: 1 }],
] as const)(
  "initializes the first editable service %s with its defaults",
  (key, operation) => {
    for (const serviceKey of ["likes", "stars", "counter"]) {
      if (serviceKey === key) break;
      mocks.readOnly.add(serviceKey);
    }
    render(<RatingHarness />);
    expect(saved()).toEqual({ type: "rating", operation });
  },
);

test("initializes rating defaults after services load without replacing an explicit numerical value", () => {
  mocks.servicesAvailable = false;
  const onChange = vi.fn();
  const { rerender } = render(
    <FileRatingActionEditor action={{ type: "rating" }} onChange={onChange} />,
  );
  expect(onChange).not.toHaveBeenCalled();
  mocks.servicesAvailable = true;
  rerender(
    <FileRatingActionEditor action={{ type: "rating" }} onChange={onChange} />,
  );
  expect(onChange).toHaveBeenCalledExactlyOnceWith({
    type: "rating",
    operation: { type: "set", serviceKey: "likes", value: true },
  });
  onChange.mockClear();
  rerender(
    <FileRatingActionEditor
      action={{
        type: "rating",
        operation: { type: "set", serviceKey: "stars", value: 0 },
      }}
      onChange={onChange}
    />,
  );
  expect(onChange).not.toHaveBeenCalled();
});

test("does not default to a read-only rating service when none are editable", () => {
  for (const key of ["likes", "stars", "counter"]) mocks.readOnly.add(key);
  render(<RatingHarness />);
  expect(saved()).toEqual({ type: "rating" });
});

test.each([
  ["likes", "Favourites"],
  ["stars", "Quality"],
  ["counter", "Count"],
])(
  "configures %s for choosing a rating later without a preset value",
  async (serviceKey, name) => {
    render(<RatingHarness initial={{ type: "ratingMenu" }} />);
    expect(saved()).toEqual({ type: "ratingMenu", serviceKey: "likes" });
    fireEvent.click(screen.getByRole("combobox", { name: "Rating service" }));
    await selectService(name);
    expect(saved()).toEqual({ type: "ratingMenu", serviceKey });
    expect(screen.queryByText("Set to:")).toBeNull();
    expect(screen.queryByText("Change by:")).toBeNull();
    expect(screen.queryByRole("button", { name: "Clear rating" })).toBeNull();
    expect(screen.queryByRole("button", { name: "Like" })).toBeNull();
    expect(screen.queryByRole("button", { name: "Decrement" })).toBeNull();
  },
);

test("numerical quick ratings preserve zero without offering a Clear action", () => {
  render(
    <RatingHarness
      initial={{
        type: "rating",
        operation: { type: "set", serviceKey: "stars" },
      }}
    />,
  );
  fireEvent.click(screen.getByRole("button", { name: "Set rating to 0 of 5" }));
  expect(saved().operation.value).toBe(0);
  expect(screen.queryByRole("button", { name: "Clear rating" })).toBeNull();
  fireEvent.click(screen.getByRole("button", { name: "Clear rating (was 0)" }));
  expect(saved().operation).toEqual({ type: "set", serviceKey: "stars" });
});

test("counter configuration stores a delta rather than a calculated rating", () => {
  render(
    <RatingHarness
      initial={{
        type: "rating",
        operation: { type: "adjust", serviceKey: "counter" },
      }}
    />,
  );
  fireEvent.click(screen.getByRole("button", { name: "Decrement" }));
  expect(saved()).toEqual({
    type: "rating",
    operation: { type: "adjust", serviceKey: "counter", delta: -1 },
  });
});

test("high-star quick-rating dropdowns offer values and zero, but no Clear action", async () => {
  mocks.starLimit = 10;
  render(
    <RatingHarness
      initial={{
        type: "rating",
        operation: { type: "set", serviceKey: "stars" },
      }}
    />,
  );
  fireEvent.click(
    screen.getByRole("button", { name: /of 10\. Click to change/ }),
  );
  const choices = await screen.findAllByRole("menuitemradio");
  expect(choices.map((choice) => choice.textContent.trim())).toEqual(
    Array.from({ length: 11 }, (_, i) => String(10 - i)),
  );
  fireEvent.click(screen.getByRole("menuitemradio", { name: "0" }));
  expect(saved().operation.value).toBe(0);
});

test("tag configuration uses a chosen local domain and cleans the committed storage tag", async () => {
  render(<TagHarness />);
  expect(saved()).toEqual({
    type: "tag",
    operation: { type: "add", serviceKey: "tags" },
  });
  const input = screen.getByRole("textbox", { name: "Tag action tag" });
  fireEvent.change(input, { target: { value: " Reviewed " } });
  expect(saved().operation.tag).toBeUndefined();
  fireEvent.keyDown(input, { key: "Enter" });
  await waitFor(() =>
    expect(saved()).toEqual({
      type: "tag",
      operation: { type: "add", serviceKey: "tags", tag: "reviewed" },
    }),
  );
  expect(mocks.clean).toHaveBeenCalledExactlyOnceWith(["Reviewed"]);
});

test("failed tag cleaning keeps the text editable without creating an executable operation", async () => {
  mocks.clean.mockRejectedValueOnce(new Error("Cleaning failed"));
  render(<TagHarness />);
  const input = screen.getByRole("textbox", { name: "Tag action tag" });
  fireEvent.change(input, { target: { value: "Reviewed" } });
  fireEvent.keyDown(input, { key: "Enter" });
  expect(await screen.findByText("Cleaning failed")).toBeTruthy();
  expect(input.getAttribute("value")).toBe("Reviewed");
  expect(saved().operation.tag).toBeUndefined();
});

test.each([
  [
    [
      ["other", "Other tags"],
      ["tags", " MY TAGS "],
    ],
    "tags",
    " MY TAGS ",
  ],
  [[["other", "Other tags"]], "other", "Other tags"],
] as const)(
  "defaults tags to Add and the preferred domain in %j",
  async (domains, key, name) => {
    mocks.tagDomains = domains.map(([domainKey, domainName]) => [
      domainKey,
      domainName,
    ]);
    render(<TagHarness />);
    expect(saved()).toEqual({
      type: "tag",
      operation: { type: "add", serviceKey: key },
    });
    expect(
      screen
        .getByRole("button", { name: "Add tag" })
        .getAttribute("aria-pressed"),
    ).toBe("true");
    const selector = screen.getByRole("combobox", {
      name: "Tag action domain",
    });
    expect(selector.textContent).toContain(name.trim());
    fireEvent.click(selector);
    expect(await screen.findByRole("listbox")).toBeTruthy();
    expect(screen.queryByRole("option", { name: "None" })).toBeNull();
  },
);

test("initializes tag defaults after domains load and preserves configured remove actions", () => {
  mocks.servicesAvailable = false;
  const onChange = vi.fn();
  const { rerender } = render(
    <FileTagActionEditor action={{ type: "tag" }} onChange={onChange} />,
  );
  expect(onChange).not.toHaveBeenCalled();
  mocks.servicesAvailable = true;
  rerender(
    <FileTagActionEditor action={{ type: "tag" }} onChange={onChange} />,
  );
  expect(onChange).toHaveBeenCalledExactlyOnceWith({
    type: "tag",
    operation: { type: "add", serviceKey: "tags" },
  });
  onChange.mockClear();
  const initial: QuickTagAction = {
    type: "tag",
    operation: { type: "remove", serviceKey: "other", tag: "reviewed" },
  };
  rerender(<FileTagActionEditor action={initial} onChange={onChange} />);
  expect(onChange).not.toHaveBeenCalled();
});
