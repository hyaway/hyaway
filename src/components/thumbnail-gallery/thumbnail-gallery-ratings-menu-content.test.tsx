// Copyright 2026 hyAway contributors
// SPDX-License-Identifier: Apache-2.0
// @vitest-environment jsdom

import { afterEach, beforeEach, expect, test, vi } from "vitest";
import {
  act,
  cleanup,
  fireEvent,
  render,
  screen,
  waitFor,
  within,
} from "@testing-library/react";
import { QueryClient, QueryClientProvider } from "@tanstack/react-query";
import { ThumbnailGalleryRatingsMenuContent } from "./thumbnail-gallery-ratings-menu-content";
import type { RatingServiceInfo } from "@/integrations/hydrus-api/models";
import type * as ManagementQueries from "@/integrations/hydrus-api/queries/manage-files";
import { ServiceType } from "@/integrations/hydrus-api/models";
import {
  ContextMenu,
  ContextMenuContent,
} from "@/components/ui-primitives/context-menu";

const mocks = vi.hoisted(() => ({
  services: vi.fn(),
  metadata: vi.fn(),
  permissions: vi.fn(),
  mutation: vi.fn(),
  mutate: vi.fn(),
  prefetch: vi.fn(),
  readOnly: new Set<string>(),
}));

vi.mock("./thumbnail-gallery-context", () => ({
  useThumbnailGalleryItemContext: () => ({
    readMetadata: (client: QueryClient) =>
      client.getQueryData(["owning-gallery"]),
  }),
}));

vi.mock("@/integrations/hydrus-api/queries/services", () => ({
  useGetServicesQuery: () => mocks.services(),
}));

vi.mock("@/integrations/hydrus-api/queries/service-rating-svg", () => ({
  usePrefetchServiceRatingSvgs: () => mocks.prefetch,
  useServiceRatingSvgQuery: () => ({ data: undefined, isLoading: false }),
}));

vi.mock("@/stores/ratings-settings-store", () => ({
  useReadOnlyRatingServiceKeys: () => mocks.readOnly,
}));

vi.mock("@/stores/theme-store", () => ({
  useActiveTheme: () => "light",
}));

vi.mock("@/integrations/hydrus-api/queries/manage-files", async (original) => ({
  ...(await original<typeof ManagementQueries>()),
  useGetSingleFileMetadata: () => mocks.metadata(),
}));

vi.mock("@/integrations/hydrus-api/queries/permissions", () => ({
  usePermissions: () => mocks.permissions(),
}));

vi.mock("@/integrations/hydrus-api/queries/ratings", () => ({
  useSetRatingMutation: () => mocks.mutation(),
}));

const services: Record<string, RatingServiceInfo> = {
  likes: {
    name: "Favourites",
    type: ServiceType.RATING_LIKE,
    type_pretty: "like/dislike",
    star_shape: "heart",
  },
  stars: {
    name: "Quality",
    type: ServiceType.RATING_NUMERICAL,
    type_pretty: "numerical",
    star_shape: "fat star",
    min_stars: 0,
    max_stars: 5,
  },
  counter: {
    name: "Score",
    type: ServiceType.RATING_INC_DEC,
    type_pretty: "inc/dec",
    star_shape: "incDecServiceIcon",
  },
};

beforeEach(() => {
  mocks.readOnly.clear();
  mocks.services.mockReturnValue({
    data: { services },
    isLoading: false,
    isError: false,
    refetch: vi.fn(),
  });
  mocks.metadata.mockReturnValue({
    data: { file_id: 42, ratings: { likes: false, stars: 3, counter: 2 } },
    isError: false,
    refetch: vi.fn(),
  });
  mocks.permissions.mockReturnValue({
    hasPermission: () => true,
    isPending: false,
    isFetched: true,
  });
  mocks.mutation.mockReturnValue({ mutate: mocks.mutate, isPending: false });
});

afterEach(() => {
  cleanup();
  vi.clearAllMocks();
});

function renderContent(pending = false) {
  const client = new QueryClient();
  client.setQueryData(["owning-gallery"], mocks.metadata().data);
  if (pending) {
    client.getMutationCache().build(
      client,
      { mutationKey: ["setRating"] },
      {
        status: "pending",
        variables: { file_id: 42, rating_service_key: "counter" },
        context: undefined,
        data: undefined,
        error: null,
        failureCount: 0,
        failureReason: null,
        isPaused: false,
        submittedAt: Date.now(),
      },
    );
  }
  render(
    <QueryClientProvider client={client}>
      <ContextMenu defaultOpen>
        <ContextMenuContent>
          <ThumbnailGalleryRatingsMenuContent fileId={42} />
        </ContextMenuContent>
      </ContextMenu>
    </QueryClientProvider>,
  );
  return client;
}

async function openService(name: string) {
  fireEvent.click(screen.getByRole("menuitem", { name: new RegExp(name) }));
  return within(await screen.findByRole("group", { name: new RegExp(name) }));
}

test("shows current ratings and edits or clears them without closing the menu", async () => {
  renderContent();

  const likes = await openService("Favourites");
  expect(
    likes
      .getByRole("menuitem", { name: "Remove dislike" })
      .getAttribute("aria-pressed"),
  ).toBe("true");

  fireEvent.click(likes.getByRole("menuitem", { name: "Like" }));
  expect(mocks.mutate).toHaveBeenLastCalledWith({
    file_id: 42,
    rating_service_key: "likes",
    rating: true,
  });
  fireEvent.click(likes.getByRole("menuitem", { name: "Remove dislike" }));
  expect(mocks.mutate).toHaveBeenLastCalledWith({
    file_id: 42,
    rating_service_key: "likes",
    rating: null,
  });

  const stars = await openService("Quality");
  fireEvent.click(
    stars.getByRole("menuitem", { name: "Set rating to 0 of 5" }),
  );
  expect(mocks.mutate).toHaveBeenLastCalledWith({
    file_id: 42,
    rating_service_key: "stars",
    rating: 0,
  });
  fireEvent.click(
    stars.getByRole("menuitem", { name: "Clear rating (was 3 of 5)" }),
  );
  expect(mocks.mutate).toHaveBeenLastCalledWith({
    file_id: 42,
    rating_service_key: "stars",
    rating: null,
  });
  expect(screen.getAllByRole("menu").length).toBeGreaterThan(1);
});

test("increments and decrements counters and prevents decrementing below zero", async () => {
  mocks.metadata.mockReturnValue({
    data: { file_id: 42, ratings: { counter: 0 } },
    isError: false,
  });
  renderContent();

  const counter = await openService("Score");
  expect(
    counter
      .getByRole("menuitem", { name: "Decrease" })
      .getAttribute("aria-disabled"),
  ).toBe("true");
  fireEvent.click(counter.getByRole("menuitem", { name: "Increase" }));
  expect(mocks.mutate).toHaveBeenCalledWith({
    file_id: 42,
    rating_service_key: "counter",
    rating: 1,
  });
});

test("counter adjustments read the current owning gallery after the controls open", async () => {
  const client = renderContent();
  const counter = await openService("Score");
  act(() => {
    client.setQueryData(["owning-gallery"], {
      file_id: 42,
      ratings: { counter: 8 },
    });
  });
  fireEvent.click(counter.getByRole("menuitem", { name: "Increase" }));
  expect(mocks.mutate).toHaveBeenCalledExactlyOnceWith({
    file_id: 42,
    rating_service_key: "counter",
    rating: 9,
  });
});

test("excludes read-only services and respects numerical services without zero", async () => {
  mocks.readOnly.add("likes");
  mocks.services.mockReturnValue({
    data: {
      services: {
        ...services,
        stars: { ...services.stars, min_stars: 1 },
      },
    },
    isLoading: false,
    isError: false,
  });
  renderContent();

  expect(screen.queryByRole("menuitem", { name: /Favourites/ })).toBeNull();
  await openService("Quality");
  expect(
    screen.queryByRole("menuitem", { name: "Set rating to 0 of 5" }),
  ).toBeNull();
});

test("does not offer editing without permission", () => {
  mocks.permissions.mockReturnValue({
    hasPermission: () => false,
    isPending: false,
  });
  renderContent();

  expect(
    screen.getByRole("menuitem", {
      name: "Requires Edit file ratings permission",
    }),
  ).toBeTruthy();
  expect(screen.queryByRole("group", { name: /Favourites/ })).toBeNull();
  expect(mocks.mutate).not.toHaveBeenCalled();
});

test("disables rating actions while saving", async () => {
  renderContent(true);

  const counter = await openService("Score");
  for (const item of counter.getAllByRole("menuitem")) {
    expect(item.getAttribute("aria-disabled")).toBe("true");
  }
  expect(
    counter
      .getByRole("menuitem", { name: "Increase" })
      .getAttribute("aria-disabled"),
  ).toBe("true");
});

test("shows loading instead of editable defaults until metadata is available", () => {
  mocks.metadata.mockReturnValue({ data: undefined, isError: false });
  renderContent();

  expect(
    screen.getByRole("menuitem", { name: "Loading ratings..." }),
  ).toBeTruthy();
  expect(screen.queryByRole("group", { name: /Favourites/ })).toBeNull();
});

test("shows an explicit empty state when all services are read-only", () => {
  for (const key of Object.keys(services)) mocks.readOnly.add(key);
  renderContent();

  expect(
    screen.getByRole("menuitem", { name: "No editable rating services" }),
  ).toBeTruthy();
});

test("offers retry when rating metadata fails to load", () => {
  const refetch = vi.fn();
  mocks.metadata.mockReturnValue({ isError: true, refetch });
  renderContent();

  fireEvent.click(
    screen.getByRole("menuitem", { name: "Could not load ratings. Retry" }),
  );
  expect(refetch).toHaveBeenCalledOnce();
  expect(screen.queryByRole("group", { name: /Favourites/ })).toBeNull();
});

test("keeps the visual rating controls in the menu's keyboard navigation", async () => {
  renderContent();

  const likes = await openService("Favourites");
  const like = likes.getByRole("menuitem", { name: "Like" });
  like.focus();
  fireEvent.keyDown(like, { key: "ArrowDown" });

  await waitFor(() => {
    expect(screen.getByRole("menuitem", { name: "Remove dislike" })).toBe(
      document.activeElement,
    );
  });
});

test("uses the compact dropdown for large numerical scales without closing Ratings", async () => {
  mocks.services.mockReturnValue({
    data: { services: { stars: { ...services.stars, max_stars: 10 } } },
    isLoading: false,
    isError: false,
  });
  renderContent();

  await openService("Quality");
  fireEvent.click(
    screen.getByRole("menuitem", {
      name: "Rating: 3 of 10. Click to change",
    }),
  );
  fireEvent.click(await screen.findByRole("menuitemradio", { name: "10" }));

  expect(mocks.mutate).toHaveBeenLastCalledWith({
    file_id: 42,
    rating_service_key: "stars",
    rating: 10,
  });
  expect(screen.getByRole("group", { name: /Quality/ })).toBeTruthy();
});

test("mounts controls and their mutation only for the invoked service", async () => {
  renderContent();

  expect(screen.getAllByRole("menuitem")).toHaveLength(3);
  expect(
    screen.getAllByRole("menuitem").map((item) => item.textContent),
  ).toEqual(["Favourites", "Quality", "Score"]);
  expect(mocks.mutation).not.toHaveBeenCalled();
  expect(screen.queryByRole("menuitem", { name: "Like" })).toBeNull();

  const likes = await openService("Favourites");
  expect(mocks.mutation).toHaveBeenCalled();
  expect(likes.getByRole("menuitem", { name: "Like" })).toBeTruthy();
  expect(screen.queryByRole("menuitem", { name: "Increase" })).toBeNull();
  expect(
    screen.queryByRole("menuitem", { name: "Set rating to 0 of 5" }),
  ).toBeNull();

  fireEvent.keyDown(likes.getByRole("menuitem", { name: "Like" }), {
    key: "ArrowLeft",
  });
  await waitFor(() => {
    expect(screen.queryByRole("group", { name: /Favourites/ })).toBeNull();
  });
  expect(screen.getByRole("menuitem", { name: /Favourites/ })).toBeTruthy();
});

test("matches the translucent menu surface without repeating the service title", async () => {
  renderContent();

  const controls = await openService("Favourites");
  expect(controls.queryByText("Favourites")).toBeNull();
  const like = controls.getByRole("menuitem", { name: "Like" });
  expect(like.className).toContain("hover:bg-transparent");
  expect(like.className).toContain("dark:hover:bg-transparent");
  const panel = screen.getByRole("menu", { name: "Favourites" });
  expect(panel.className).toContain("bg-popover/95");
  expect(panel.className).toContain("supports-backdrop-filter:bg-popover/75");
  expect(panel.className).toContain("backdrop-blur-sm");
});
