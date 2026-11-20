// Copyright 2026 hyAway contributors
// SPDX-License-Identifier: Apache-2.0
// @vitest-environment jsdom

import { Suspense, startTransition } from "react";
import { QueryClient, QueryClientProvider } from "@tanstack/react-query";
import { act, cleanup, render, screen } from "@testing-library/react";
import { afterEach, beforeEach, expect, test, vi } from "vitest";
import { FileDetail } from "./file-detail";
import type { FileMetadata } from "@/integrations/hydrus-api/models";

const metadataGate = vi.hoisted(() => {
  let resolve!: () => void;
  const pending = new Promise<void>((complete) => {
    resolve = complete;
  });
  return { pending, resolve, blocked: true, fileId: 2 };
});
const files = vi.hoisted(() => [
  { file_id: 1, mime: "image/png" },
  { file_id: 2, mime: "image/png" },
]);

vi.mock("./file-viewer", () => ({
  FileViewer: ({ data }: { data: FileMetadata }) => (
    <div>Image {data.file_id}</div>
  ),
}));
vi.mock("./file-page-header", () => ({ FilePageHeader: () => null }));
vi.mock("./file-detail-skeleton", () => ({
  FileDetailSkeleton: () => null,
  FileDetailMetadataSkeleton: () => <div>Preparing metadata</div>,
}));
vi.mock("./file-viewer-settings-popover", () => ({
  FileViewerSettingsPopover: () => null,
}));
vi.mock("./content-details-table", () => ({
  ContentDetailsTable: () => null,
}));
vi.mock("./file-info-table", () => ({
  FileInfoTable: ({ data }: { data: FileMetadata }) => {
    if (data.file_id === metadataGate.fileId && metadataGate.blocked)
      throw metadataGate.pending;
    return <div>Metadata {data.file_id}</div>;
  },
}));
vi.mock("./file-notes-section", () => ({
  FileNotesSection: ({ data }: { data: FileMetadata }) => (
    <button>Edit notes {data.file_id}</button>
  ),
}));
vi.mock("./file-ratings-section", () => ({
  FileRatingsSection: () => null,
}));
vi.mock("./file-status-badges", () => ({
  FileStatusBadges: () => null,
}));
vi.mock("./file-urls-section", () => ({ FileUrlsSection: () => null }));
vi.mock("./viewing-statistics-table", () => ({
  ViewingStatisticsTable: () => null,
}));
vi.mock("@/components/page-shell/page-header-actions", () => ({
  PageHeaderActions: () => null,
}));
vi.mock("@/components/page-shell/page-floating-footer", () => ({
  PageFloatingFooter: () => null,
}));
vi.mock("@/components/tag/file-tags-sidebar", () => ({
  FileTagsSidebar: ({ fileId }: { fileId: number }) => (
    <div>Sidebar {fileId}</div>
  ),
}));
vi.mock("@/components/tag/inline-tags-list", () => ({
  InlineTagsList: () => null,
}));
vi.mock("@/hooks/use-file-actions", () => ({
  useFileActions: () => ({ groups: [] }),
  LOADING_ACTIONS: [],
}));
vi.mock("@/hooks/use-watch-history-tracking", () => ({
  useLocalWatchHistoryTracker: () => {},
  useRemoteFileViewTimeTracker: () => {},
}));
vi.mock("@/integrations/hydrus-api/queries/manage-files", () => ({
  useGetSingleFileMetadata: (fileId: number) => ({
    data: files[fileId - 1],
    isLoading: false,
    isError: false,
  }),
}));

beforeEach(() => {
  metadataGate.blocked = true;
  metadataGate.fileId = 2;
  metadataGate.pending = new Promise<void>((resolve) => {
    metadataGate.resolve = resolve;
  });
});
afterEach(cleanup);

test.each([false, true])(
  "commits the first image before secondary details (transition=%s)",
  async (transition) => {
    metadataGate.fileId = 1;
    const queryClient = new QueryClient();
    const view = (show: boolean) => (
      <QueryClientProvider client={queryClient}>
        <Suspense fallback={<div>Loading details</div>}>
          {show ? <FileDetail fileId={1} /> : null}
        </Suspense>
      </QueryClientProvider>
    );
    const { rerender } = render(view(false));
    act(() => {
      if (transition) startTransition(() => rerender(view(true)));
      else rerender(view(true));
    });

    expect(screen.getByText("Image 1")).toBeTruthy();
    expect(screen.getByText("Preparing metadata")).toBeTruthy();
    expect(screen.queryByText("Loading details")).toBeNull();
    expect(screen.queryByRole("button", { name: "Edit notes 1" })).toBeNull();

    await act(async () => {
      metadataGate.blocked = false;
      metadataGate.resolve();
      await metadataGate.pending;
    });

    expect(await screen.findByText("Metadata 1")).toBeTruthy();
    expect(screen.queryByText("Preparing metadata")).toBeNull();
  },
);

test("updates the image before slow metadata and blocks actions on the previous file", async () => {
  const queryClient = new QueryClient();
  const view = (fileId: number) => (
    <QueryClientProvider client={queryClient}>
      <Suspense fallback={<div>Loading details</div>}>
        <FileDetail fileId={fileId} />
      </Suspense>
    </QueryClientProvider>
  );
  const { rerender } = render(view(1));
  expect(screen.getByText("Image 1")).toBeTruthy();
  expect(
    (await screen.findByRole("button", { name: "Edit notes 1" })).closest(
      "[inert]",
    ),
  ).toBeNull();

  rerender(view(2));

  expect(
    screen.getByText("Image 2").closest('[style*="display: none"]'),
  ).toBeNull();
  expect(screen.queryByText("Loading details")).toBeNull();
  expect(screen.getByText("Sidebar 2")).toBeTruthy();
  const staleNotes = screen.getByRole("button", { name: "Edit notes 1" });
  expect(staleNotes.closest("[inert]")).not.toBeNull();
  expect(staleNotes.closest('[aria-busy="true"]')).not.toBeNull();

  await act(async () => {
    metadataGate.blocked = false;
    metadataGate.resolve();
    await metadataGate.pending;
  });

  expect(await screen.findByText("Metadata 2")).toBeTruthy();
  expect(
    screen.getByRole("button", { name: "Edit notes 2" }).closest("[inert]"),
  ).toBeNull();
  expect(screen.queryByRole("button", { name: "Edit notes 1" })).toBeNull();
});
