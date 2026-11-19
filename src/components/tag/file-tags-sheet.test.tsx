// Copyright 2026 hyAway contributors
// SPDX-License-Identifier: Apache-2.0
// @vitest-environment jsdom

import { cleanup, fireEvent, render, screen } from "@testing-library/react";
import { QueryClient, QueryClientProvider } from "@tanstack/react-query";
import { afterEach, beforeEach, expect, test, vi } from "vitest";
import { FileTagsSheet } from "./file-tags-sheet";
import type { TagItem } from "@/lib/tag-sidebar-types";
import { TagStatus } from "@/integrations/hydrus-api/models";
import { formatDuration } from "@/lib/format-utils";

const mocks = vi.hoisted(() => ({ metadata: vi.fn() }));
vi.mock("@/integrations/hydrus-api/api-client", () => ({
  getFileMetadata: mocks.metadata,
}));
vi.mock("@/integrations/hydrus-api/hydrus-config-store", () => ({
  useIsApiConfigured: () => true,
}));
vi.mock("@/hooks/use-url-with-api-key", () => ({
  useThumbnailUrl: (fileId: number) => ({
    url: `https://hydrus.test/thumbnail?file_id=${fileId}`,
    onLoad: vi.fn(),
    onError: vi.fn(),
  }),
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
  const thumbnail = screen.getByRole("img", {
    name: "Thumbnail for file ID 42",
  });
  expect(thumbnail.getAttribute("src")).toBe(
    "https://hydrus.test/thumbnail?file_id=42",
  );
  expect(
    thumbnail.nextElementSibling?.contains(screen.getByText("File 42")),
  ).toBe(true);
  expect(await screen.findByText("creator:alice")).toBeTruthy();
  expect(screen.getByText("series:example")).toBeTruthy();
  expect(screen.queryByText("creator:pending")).toBeNull();
  expect(screen.queryByText("creator:storage-only")).toBeNull();
  expect(mocks.metadata).toHaveBeenCalledExactlyOnceWith([42]);
});

test("shows compact file information beside the thumbnail", async () => {
  mocks.metadata.mockResolvedValue({
    metadata: [
      {
        file_id: 42,
        filetype_human: "MP4",
        size: 1048576,
        width: 1920,
        height: 1080,
        duration: 65000,
        tags,
      },
    ],
  });
  renderSheet();
  const summary = await screen.findByText("MP4 / 1 MB");
  expect(summary.parentElement?.previousElementSibling).toBe(
    screen.getByRole("img", { name: "Thumbnail for file ID 42" }),
  );
  expect(
    screen.getByText(`1920 x 1080 / ${formatDuration(65000)}`),
  ).toBeTruthy();
  expect(screen.queryByText("File 42")).toBeNull();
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
