// Copyright 2026 hyAway contributors
// SPDX-License-Identifier: Apache-2.0
// @vitest-environment jsdom

import { act, cleanup, renderHook } from "@testing-library/react";
import { QueryClient, QueryClientProvider } from "@tanstack/react-query";
import { afterEach, beforeEach, expect, test, vi } from "vitest";
import { ServiceType } from "../models";
import { useAllKnownTagsServiceQuery, useLocalTagServices } from "./services";
import { useRatingServices } from "./use-rating-services";
import type { ReactNode } from "react";
import type { GetServicesResponse } from "../models";

vi.mock("../hydrus-config-store", () => ({
  useIsApiConfigured: () => true,
}));
vi.mock("./service-rating-svg", () => ({
  usePrefetchServiceRatingSvgs: () => vi.fn(),
}));

const data: GetServicesResponse = {
  version: 1,
  hydrus_version: 1,
  services: {
    all: {
      name: "All tags",
      type_pretty: "all known tags",
      type: ServiceType.ALL_KNOWN_TAGS,
    },
    tags: {
      name: "My tags",
      type_pretty: "local tags",
      type: ServiceType.LOCAL_TAG_DOMAIN,
    },
    rating: {
      name: "Favorites",
      type_pretty: "like/dislike",
      type: ServiceType.RATING_LIKE,
      star_shape: "fat star",
    },
  },
};

let client: QueryClient;

beforeEach(() => {
  client = new QueryClient({
    defaultOptions: { queries: { staleTime: Infinity, retry: false } },
  });
  client.setQueryData(["getServices"], data);
});

afterEach(() => {
  cleanup();
  client.clear();
});

function wrapper({ children }: { children: ReactNode }) {
  return <QueryClientProvider client={client}>{children}</QueryClientProvider>;
}

test.each([
  ["all known tags", useAllKnownTagsServiceQuery],
  ["local tags", useLocalTagServices],
  ["ratings", useRatingServices],
] as const)("%s ignores unused query state changes", async (_, useServices) => {
  let renders = 0;
  renderHook(
    () => {
      renders++;
      useServices();
    },
    { wrapper },
  );
  const initialRenders = renders;

  await act(async () => {
    await client.invalidateQueries({
      queryKey: ["getServices"],
      refetchType: "none",
    });
    await new Promise((resolve) => setTimeout(resolve, 0));
  });

  expect(client.getQueryState(["getServices"])?.isInvalidated).toBe(true);
  expect(renders).toBe(initialRenders);
});
