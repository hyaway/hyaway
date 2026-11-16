// Copyright 2026 hyAway contributors
// SPDX-License-Identifier: Apache-2.0
// @vitest-environment jsdom

import { useState } from "react";
import {
  cleanup,
  fireEvent,
  render,
  screen,
  waitFor,
} from "@testing-library/react";
import { afterEach, beforeEach, expect, test, vi } from "vitest";
import {
  FileRatingActionEditor,
  FileTagActionEditor,
} from "./file-action-configuration-editor";
import type {
  QuickRatingAction,
  QuickRatingMenuAction,
  QuickTagAction,
} from "@/lib/quick-actions";
import type * as ServicesQueries from "@/integrations/hydrus-api/queries/services";
import { ServiceType } from "@/integrations/hydrus-api/models";

const mocks = vi.hoisted(() => ({
  clean: vi.fn(),
  readOnly: new Set<string>(),
  starLimit: 5,
}));
vi.mock("@/stores/theme-store", () => ({ useActiveTheme: () => "light" }));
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
      data: {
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
      },
      isLoading: false,
      isError: false,
    }),
    useLocalTagServices: () => ({
      localTagServices: [["tags", { name: "My tags" }]],
      localTagServicesByKey: new Map([["tags", { name: "My tags" }]]),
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
  }: {
    value: string;
    onChange: (value: string) => void;
    onSubmit: (value: string) => Promise<void>;
    ariaLabel: string;
  }) => (
    <input
      aria-label={ariaLabel}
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
  mocks.starLimit = 5;
  mocks.readOnly.clear();
  mocks.clean.mockResolvedValue({ tags: ["reviewed"] });
});
afterEach(() => {
  cleanup();
  vi.clearAllMocks();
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
function TagHarness() {
  const [action, setAction] = useState<QuickTagAction>({ type: "tag" });
  return (
    <>
      <FileTagActionEditor action={action} onChange={setAction} />
      <output>{JSON.stringify(action)}</output>
    </>
  );
}
function saved() {
  return JSON.parse(screen.getByRole("status").textContent);
}

test("selects a rating service without implicitly creating Clear, then configures Like", async () => {
  render(<RatingHarness />);
  expect(
    screen.queryByRole("button", { name: "Remove rating action" }),
  ).toBeNull();
  fireEvent.click(
    screen.getByRole("button", { name: "Select rating service..." }),
  );
  fireEvent.click(
    await screen.findByRole("menuitemradio", { name: "Favourites" }),
  );
  expect(saved()).toEqual({
    type: "rating",
    operation: { type: "set", serviceKey: "likes" },
  });
  await waitFor(() => expect(screen.queryByRole("menu")).toBeNull());
  expect(screen.queryByRole("button", { name: "Clear rating" })).toBeNull();
  fireEvent.click(screen.getByRole("button", { name: "Like" }));
  expect(saved()).toEqual({
    type: "rating",
    operation: { type: "set", serviceKey: "likes", value: true },
  });
  fireEvent.click(screen.getByRole("button", { name: "Favourites" }));
  fireEvent.click(
    await screen.findByRole("menuitemradio", { name: "Favourites" }),
  );
  await waitFor(() => expect(screen.queryByRole("menu")).toBeNull());
  fireEvent.click(screen.getByRole("button", { name: "Favourites" }));
  fireEvent.click(await screen.findByRole("menuitemradio", { name: "None" }));
  await waitFor(() => expect(screen.queryByRole("menu")).toBeNull());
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
    fireEvent.click(
      screen.getByRole("button", { name: "Select rating service..." }),
    );
    fireEvent.click(await screen.findByRole("menuitemradio", { name }));
    expect(saved()).toEqual({ type: "ratingMenu", serviceKey });
    await waitFor(() => expect(screen.queryByRole("menu")).toBeNull());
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
  fireEvent.click(screen.getByRole("button", { name: "Add tag" }));
  fireEvent.click(screen.getByRole("button", { name: "Select tag domain..." }));
  fireEvent.click(
    await screen.findByRole("menuitemradio", { name: "My tags" }),
  );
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
  fireEvent.click(screen.getByRole("button", { name: "Add tag" }));
  fireEvent.click(screen.getByRole("button", { name: "Select tag domain..." }));
  fireEvent.click(
    await screen.findByRole("menuitemradio", { name: "My tags" }),
  );
  const input = screen.getByRole("textbox", { name: "Tag action tag" });
  fireEvent.change(input, { target: { value: "Reviewed" } });
  fireEvent.keyDown(input, { key: "Enter" });
  expect(await screen.findByText("Cleaning failed")).toBeTruthy();
  expect(input.getAttribute("value")).toBe("Reviewed");
  expect(saved().operation.tag).toBeUndefined();
});
