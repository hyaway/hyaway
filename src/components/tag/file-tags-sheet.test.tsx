// Copyright 2026 hyAway contributors
// SPDX-License-Identifier: Apache-2.0
// @vitest-environment jsdom

import { cleanup, fireEvent, render, screen } from "@testing-library/react";
import { QueryClient, QueryClientProvider } from "@tanstack/react-query";
import { afterEach, beforeEach, expect, test, vi } from "vitest";
import { FileTagsSheet } from "./file-tags-sheet";
import type { TagItem } from "@/lib/tag-sidebar-types";
import { TagStatus } from "@/integrations/hydrus-api/models";

const mocks = vi.hoisted(() => ({ metadata: vi.fn() }));
vi.mock("@/integrations/hydrus-api/api-client", () => ({
  getFileMetadata: mocks.metadata,
}));
vi.mock("@/integrations/hydrus-api/hydrus-config-store", () => ({
  useIsApiConfigured: () => true,
}));
vi.mock("@/integrations/hydrus-api/queries/services", () => ({
  useAllKnownTagsServiceQuery: () => ({
    data: "all",
    isPending: false,
    isError: false,
    refetch: vi.fn(),
  }),
}));
vi.mock("./tags-sidebar", () => ({
  TagsSidebar: ({
    tags,
    itemsCount,
  }: {
    tags: Array<TagItem>;
    itemsCount: number;
  }) => (
    <ul aria-label={`${itemsCount} file's tags`}>
      {tags.map((tag) => (
        <li key={`${tag.namespace}:${tag.tag}`}>
          {tag.namespace}:{tag.tag}
        </li>
      ))}
    </ul>
  ),
}));

let client: QueryClient;
const tags = {
  all: {
    display_tags: {
      [TagStatus.CURRENT]: ["creator:alice", "series:example"],
      [TagStatus.PENDING]: ["creator:pending"],
    },
    storage_tags: { [TagStatus.CURRENT]: ["creator:storage-only"] },
  },
};

beforeEach(() => {
  client = new QueryClient({ defaultOptions: { queries: { retry: false } } });
  mocks.metadata.mockReset();
  mocks.metadata.mockResolvedValue({ metadata: [{ file_id: 42, tags }] });
});
afterEach(() => {
  cleanup();
  client.clear();
});

function renderSheet() {
  return render(
    <QueryClientProvider client={client}>
      <FileTagsSheet fileId={42} onClose={vi.fn()} />
    </QueryClientProvider>,
  );
}

test("opens all of the file's current displayed tags", async () => {
  renderSheet();
  expect(await screen.findByText("creator:alice")).toBeTruthy();
  expect(screen.getByText("series:example")).toBeTruthy();
  expect(screen.queryByText("creator:pending")).toBeNull();
  expect(screen.queryByText("creator:storage-only")).toBeNull();
  expect(mocks.metadata).toHaveBeenCalledExactlyOnceWith([42]);
});

test("reports a load failure and retries from the panel", async () => {
  mocks.metadata.mockRejectedValueOnce(new Error("Network unavailable"));
  renderSheet();
  expect(await screen.findByRole("alert")).toHaveProperty(
    "textContent",
    "Could not load this file's tags.",
  );
  fireEvent.click(screen.getByRole("button", { name: "Try again" }));
  expect(await screen.findByText("creator:alice")).toBeTruthy();
  expect(mocks.metadata).toHaveBeenCalledTimes(2);
});

test("explains when the file has no tags", async () => {
  mocks.metadata.mockResolvedValue({ metadata: [{ file_id: 42, tags: {} }] });
  renderSheet();
  expect(await screen.findByText("No tags for this file.")).toBeTruthy();
  expect(screen.queryByRole("list")).toBeNull();
});
