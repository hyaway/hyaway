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
import {
  QueryClient,
  QueryClientProvider,
  useQuery,
} from "@tanstack/react-query";
import { ThumbnailGalleryRatingsMenuContent } from "./thumbnail-gallery-ratings-menu-content";
import { ThumbnailActionsProvider } from "./thumbnail-action-executor";
import type { RatingServiceInfo } from "@/integrations/hydrus-api/models";
import type { ThumbnailItemActionData } from "./thumbnail-action-executor";
import type * as ManagementQueries from "@/integrations/hydrus-api/queries/manage-files";
import { ServiceType } from "@/integrations/hydrus-api/models";
import {
  ContextMenu,
  ContextMenuContent,
} from "@/components/ui-primitives/context-menu";

const mocks = vi.hoisted(() => ({
  services: vi.fn(),
  galleryItem: vi.fn<() => ThumbnailItemActionData>(),
  details: vi.fn(),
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
  useGetSingleFileMetadata: () => mocks.details(),
  useClearFileViewsMutation: () => ({ mutate: vi.fn() }),
  useClearFileViewtimeMutation: () => ({ mutate: vi.fn() }),
}));

vi.mock("@/hooks/use-file-actions", () => ({
  useFileManagementActionFactory: () => ({ forFile: vi.fn() }),
  useFileOpeningActionFactory: () => vi.fn(),
  useFilePageActionFactory: () => vi.fn(),
}));
vi.mock("@/hooks/use-file-tag-actions", () => ({
  useFileTagActions: () => ({
    updateTag: vi.fn(),
    getError: vi.fn(),
    getServiceName: vi.fn(),
    isPendingNow: () => false,
  }),
}));
vi.mock("@/hooks/use-review-queue-navigation", () => ({
  useReviewQueueNavigation: () => ({
    startReview: vi.fn(),
    addToReview: vi.fn(),
  }),
}));
vi.mock("@/stores/review-queue-store", () => ({
  useReviewQueueRemaining: () => 0,
}));
vi.mock("@/stores/thumbnail-interaction-settings-store", () => ({
  useThumbnailActionBindings: () => ({
    primary: { type: "open" },
    secondary: { type: "contextMenu" },
    buttons: [],
  }),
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

const item: ThumbnailItemActionData = {
  file_id: 42,
  mime: "image/png",
  ext: "png",
  filetype_human: "PNG",
  ratings: { likes: false, stars: 3, counter: 2 },
};

beforeEach(() => {
  mocks.readOnly.clear();
  mocks.services.mockReturnValue({
    data: { services },
    isLoading: false,
    isError: false,
    refetch: vi.fn(),
  });
  mocks.galleryItem.mockReturnValue(item);
  mocks.permissions.mockReturnValue({
    hasPermission: () => true,
    isPending: false,
    isFetched: true,
  });
  mocks.mutation.mockReturnValue({ mutate: mocks.mutate, isPending: false });
});

afterEach(() => {
  cleanup();
  expect(mocks.details).not.toHaveBeenCalled();
  vi.clearAllMocks();
});

function GalleryRatingsContent({
  serviceKey,
  direct,
}: {
  serviceKey?: string;
  direct?: boolean;
}) {
  const { data } = useQuery({
    queryKey: ["owning-gallery"],
    queryFn: (): Promise<ThumbnailItemActionData> => {
      throw new Error("This test must not fetch metadata.");
    },
    enabled: false,
  });
  if (!data) throw new Error("Missing gallery fixture.");
  return (
    <ThumbnailGalleryRatingsMenuContent
      item={data}
      serviceKey={serviceKey}
      direct={direct}
    />
  );
}

function renderContent(pending = false, serviceKey?: string, direct = false) {
  const client = new QueryClient();
  client.setQueryData(["owning-gallery"], mocks.galleryItem());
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
      <ThumbnailActionsProvider surface="gallery">
        <ContextMenu
          defaultOpen
          orientation={direct ? "horizontal" : "vertical"}
        >
          <ContextMenuContent>
            <GalleryRatingsContent serviceKey={serviceKey} direct={direct} />
          </ContextMenuContent>
        </ContextMenu>
      </ThumbnailActionsProvider>
    </QueryClientProvider>,
  );
  return client;
}

async function openService(name: string) {
  fireEvent.click(screen.getByRole("menuitem", { name: new RegExp(name) }));
  return within(await screen.findByRole("group", { name: new RegExp(name) }));
}

test.each([
  ["likes", "Favourites", "heart"],
  ["stars", "Quality", "carambola"],
  ["counter", "Score", "square-filled"],
])(
  "labels the configured %s submenu as a rating action",
  async (key, name, icon) => {
    renderContent(false, key);
    const parent = screen.getByRole("menuitem", {
      name: `Pick ${name} rating`,
    });
    expect(screen.getAllByRole("menuitem")).toHaveLength(1);
    expect(parent.querySelector(`.tabler-icon-${icon}`)).not.toBeNull();
    fireEvent.click(parent);
    expect(await screen.findByRole("group", { name })).toBeTruthy();
    expect(mocks.mutate).not.toHaveBeenCalled();
  },
);

test("opens only the configured service controls without changing its rating", async () => {
  renderContent(false, "likes", true);
  const like = await screen.findByRole("menuitem", { name: "Like" });
  expect(screen.queryByRole("menuitem", { name: "Quality" })).toBeNull();
  expect(screen.queryByRole("menuitem", { name: "Favourites" })).toBeNull();
  expect(mocks.mutate).not.toHaveBeenCalled();
  act(() => like.focus());
  fireEvent.keyDown(like, { key: "ArrowRight" });
  await waitFor(() =>
    expect(document.activeElement).toBe(
      screen.getByRole("menuitem", { name: "Remove dislike" }),
    ),
  );
  expect(mocks.mutate).not.toHaveBeenCalled();
  fireEvent.click(like);
  expect(mocks.mutate).toHaveBeenCalledExactlyOnceWith({
    file_id: 42,
    rating_service_key: "likes",
    rating: true,
  });
});

test.each([
  ["", "Choose a rating service in settings"],
  ["missing", "The selected rating service is unavailable"],
])(
  "explains an unusable selected rating service (%s)",
  (serviceKey, message) => {
    renderContent(false, serviceKey, true);
    expect(
      screen
        .getByRole("menuitem", { name: message })
        .getAttribute("aria-disabled"),
    ).toBe("true");
    expect(screen.queryByRole("menuitem", { name: "Like" })).toBeNull();
    expect(mocks.mutate).not.toHaveBeenCalled();
  },
);

test("does not offer controls for a selected service made read-only", () => {
  mocks.readOnly.add("likes");
  renderContent(false, "likes", true);
  expect(
    screen
      .getByRole("menuitem", {
        name: "The selected rating service is read-only",
      })
      .getAttribute("aria-disabled"),
  ).toBe("true");
  expect(mocks.mutate).not.toHaveBeenCalled();
});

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
  mocks.galleryItem.mockReturnValue({ ...item, ratings: { counter: 0 } });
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
    client.setQueryData<ThumbnailItemActionData>(["owning-gallery"], {
      ...item,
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
  for (const menuItem of counter.getAllByRole("menuitem")) {
    expect(menuItem.getAttribute("aria-disabled")).toBe("true");
  }
  expect(
    counter
      .getByRole("menuitem", { name: "Increase" })
      .getAttribute("aria-disabled"),
  ).toBe("true");
});

test("unknown gallery ratings remain unavailable without fetching detail metadata", () => {
  mocks.galleryItem.mockReturnValue({ ...item, ratings: undefined });
  renderContent();

  expect(
    screen.getByRole("menuitem", {
      name: "Ratings are unavailable for this file",
    }),
  ).toBeTruthy();
  expect(screen.queryByRole("group", { name: /Favourites/ })).toBeNull();
});

test("known unrated gallery data offers controls without fetching detail metadata", async () => {
  mocks.galleryItem.mockReturnValue({ ...item, ratings: {} });
  const client = renderContent();
  const likes = await openService("Favourites");
  expect(
    likes.getByRole("menuitem", { name: "Like" }).getAttribute("aria-pressed"),
  ).toBe("false");
  expect(
    likes
      .getByRole("menuitem", { name: "Dislike" })
      .getAttribute("aria-pressed"),
  ).toBe("false");
  expect(client.getQueryState(["getSingleFileMetadata", 42])).toBeUndefined();
  expect(mocks.details).not.toHaveBeenCalled();
});

test("open controls follow updates to gallery metadata without a detail query", async () => {
  const client = renderContent();
  await openService("Favourites");
  act(() => {
    client.setQueryData<ThumbnailItemActionData>(["owning-gallery"], {
      ...item,
      ratings: { likes: true },
    });
  });
  await waitFor(() => {
    expect(
      screen
        .getByRole("menuitem", { name: "Remove like" })
        .getAttribute("aria-pressed"),
    ).toBe("true");
  });
  expect(client.getQueryState(["getSingleFileMetadata", 42])).toBeUndefined();
  expect(mocks.details).not.toHaveBeenCalled();
});

test("shows an explicit empty state when all services are read-only", () => {
  for (const key of Object.keys(services)) mocks.readOnly.add(key);
  renderContent();

  expect(
    screen.getByRole("menuitem", { name: "No editable rating services" }),
  ).toBeTruthy();
});

test("offers retry when rating services fail to load", () => {
  const refetch = vi.fn();
  mocks.services.mockReturnValue({ isError: true, refetch });
  renderContent();

  fireEvent.click(
    screen.getByRole("menuitem", { name: "Could not load ratings. Retry" }),
  );
  expect(refetch).toHaveBeenCalledOnce();
  expect(screen.queryByRole("group", { name: /Favourites/ })).toBeNull();
});

test.each([
  ["Favourites", "Like", "Remove dislike"],
  ["Quality", "Set rating to 0 of 5", "Set rating to 1 of 5"],
  ["Score", "Decrease", "Increase"],
])(
  "navigates %s controls horizontally without leaving the submenu",
  async (service, firstLabel, secondLabel) => {
    renderContent();
    const controls = await openService(service);
    const first = controls.getByRole("menuitem", { name: firstLabel });
    const second = controls.getByRole("menuitem", { name: secondLabel });
    act(() => first.focus());
    fireEvent.keyDown(first, { key: "ArrowRight" });
    await waitFor(() => expect(document.activeElement).toBe(second));
    expect(first.tabIndex).toBe(-1);
    expect(second.tabIndex).toBe(0);
    expect(
      controls
        .getAllByRole("menuitem")
        .filter((control) => control.tabIndex === 0),
    ).toEqual([second]);
    fireEvent.keyDown(second, { key: "ArrowLeft" });
    await waitFor(() => expect(document.activeElement).toBe(first));
    expect(first.tabIndex).toBe(0);
    expect(second.tabIndex).toBe(-1);
    expect(mocks.mutate).not.toHaveBeenCalled();
    fireEvent.keyDown(first, { key: "Escape" });
    await waitFor(() => {
      expect(screen.queryByRole("group", { name: service })).toBeNull();
      expect(document.activeElement).toBe(
        screen.getByRole("menuitem", { name: new RegExp(service) }),
      );
    });
  },
);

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

test("mounts controls only for the invoked service", async () => {
  renderContent();

  expect(screen.getAllByRole("menuitem")).toHaveLength(3);
  expect(
    screen.getAllByRole("menuitem").map((menuItem) => menuItem.textContent),
  ).toEqual(["Favourites", "Quality", "Score"]);
  expect(mocks.mutation).toHaveBeenCalled();
  expect(screen.queryByRole("menuitem", { name: "Like" })).toBeNull();

  const likes = await openService("Favourites");
  expect(mocks.mutation).toHaveBeenCalled();
  expect(likes.getByRole("menuitem", { name: "Like" })).toBeTruthy();
  expect(screen.queryByRole("menuitem", { name: "Increase" })).toBeNull();
  expect(
    screen.queryByRole("menuitem", { name: "Set rating to 0 of 5" }),
  ).toBeNull();

  fireEvent.keyDown(likes.getByRole("menuitem", { name: "Like" }), {
    key: "Escape",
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
