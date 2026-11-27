// Copyright 2026 hyAway contributors
// SPDX-License-Identifier: Apache-2.0
// @vitest-environment jsdom

import { cleanup, render, screen } from "@testing-library/react";
import { afterEach, expect, test, vi } from "vitest";
import { FileViewer } from "./file-viewer";
import { FileViewerSkeleton } from "./file-viewer-skeleton";
import type { FileMetadata } from "@/integrations/hydrus-api/models";
import type { ReactNode } from "react";

const imports = vi.hoisted(() => ({
  image: false,
  video: false,
  audio: false,
}));

vi.mock("./viewers/image-viewer", () => {
  imports.image = true;
  return { ImageViewer: () => <div>Image viewer</div> };
});
vi.mock("./viewers/video-viewer", () => {
  imports.video = true;
  return { VideoViewer: () => <div>Video viewer</div> };
});
vi.mock("./viewers/audio-viewer", () => {
  imports.audio = true;
  return { AudioViewer: () => <div>Audio viewer</div> };
});
vi.mock("./viewers/deleted-file-viewer", () => ({
  DeletedFileViewer: () => <div>Deleted file viewer</div>,
}));
const boundaryProps = vi.hoisted(() => ({
  last: null as Record<string, unknown> | null,
}));
vi.mock("./viewers/media-swipe-card", () => ({
  MediaSwipeBoundary: (
    props: Record<string, unknown> & { children: ReactNode },
  ) => {
    boundaryProps.last = props;
    return props.children;
  },
}));
vi.mock("./ratings-overlay", () => ({ RatingsOverlay: () => null }));
vi.mock("./file-detail-quick-actions", () => ({
  FileDetailActionsProvider: ({ children }: { children: ReactNode }) =>
    children,
  FileDetailQuickActions: () => null,
}));
vi.mock("@/hooks/use-url-with-api-key", () => {
  const media = () => ({ url: "/media", onLoad: vi.fn(), onError: vi.fn() });
  return {
    useFullFileIdUrl: media,
    useRenderFileIdUrl: media,
    useImagePreviewUrl: media,
    useImageDetailCheckpoints: () => undefined,
    RenderFormat: { WEBP: 33 },
  };
});

const data = {
  file_id: 42,
  mime: "image/png",
  ext: "png",
  filetype_enum: 1,
  filetype_forced: false,
  filetype_human: "PNG",
  width: 200,
  height: 200,
  size: 1,
  duration: null,
  has_audio: false,
  hash: "fixture",
  num_frames: 1,
  num_words: null,
} satisfies FileMetadata;

afterEach(cleanup);

test("shows images immediately while deferring unused media implementations", async () => {
  const { rerender } = render(<FileViewer data={data} />);
  expect(imports.video).toBe(false);
  expect(imports.audio).toBe(false);
  expect(screen.getByText("Image viewer")).toBeTruthy();
  expect(imports.image).toBe(true);

  rerender(<FileViewer data={{ ...data, mime: "video/mp4" }} />);
  expect(await screen.findByText("Video viewer")).toBeTruthy();
  expect(imports.video).toBe(true);
  expect(imports.audio).toBe(false);

  rerender(<FileViewer data={{ ...data, mime: "audio/mpeg" }} />);
  expect(await screen.findByText("Audio viewer")).toBeTruthy();
  expect(imports.audio).toBe(true);
});

test("wraps permanently deleted files in MediaSwipeBoundary without an image initialPreview", () => {
  const imageNavigation = {
    previous: null,
    next: null,
    navigate: vi.fn(),
  };
  render(
    <FileViewer
      data={{ ...data, is_deleted: true, is_trashed: false }}
      imageNavigation={imageNavigation}
    />,
  );
  expect(screen.getByText("Deleted file viewer")).toBeTruthy();
  expect(boundaryProps.last?.navigation).toBe(imageNavigation);
  expect(boundaryProps.last?.initialPreview).toBeUndefined();
});

test("does not draw an inset ring border on the loading skeleton", () => {
  const { container } = render(<FileViewerSkeleton hasNavigation />);
  for (const el of container.querySelectorAll("div")) {
    expect(el.className).not.toMatch(/inset-ring|border/);
  }
});
