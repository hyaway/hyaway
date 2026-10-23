// Copyright 2026 hyAway contributors
// SPDX-License-Identifier: Apache-2.0
// @vitest-environment jsdom

import { act, cleanup, fireEvent, renderHook } from "@testing-library/react";
import { afterEach, beforeEach, expect, test, vi } from "vitest";
import { useVideoFirstFrame } from "./use-video-first-frame";

const SOURCE = "http://localhost/video-42.mp4";
const NEXT_SOURCE = "http://localhost/video-43.mp4";
type FrameCallback = Parameters<
  HTMLVideoElement["requestVideoFrameCallback"]
>[0];

beforeEach(() => {
  vi.useFakeTimers();
  vi.stubGlobal("requestAnimationFrame", (callback: FrameRequestCallback) =>
    window.setTimeout(() => callback(performance.now()), 16),
  );
  vi.stubGlobal("cancelAnimationFrame", (id: number) =>
    window.clearTimeout(id),
  );
});
afterEach(() => {
  cleanup();
  vi.useRealTimers();
  vi.unstubAllGlobals();
});

function createVideo() {
  const video = document.createElement("video");
  let source = SOURCE;
  let readyState = 0;
  let paused = false;
  let seeking = false;
  let nextId = 0;
  const callbacks = new Map<number, FrameCallback>();
  const request = vi.fn((callback: FrameCallback) => {
    const id = ++nextId;
    callbacks.set(id, callback);
    return id;
  });
  const cancel = vi.fn((id: number) => callbacks.delete(id));
  Object.defineProperties(video, {
    currentSrc: { get: () => source },
    readyState: { get: () => readyState },
    paused: { get: () => paused },
    seeking: { get: () => seeking },
    requestVideoFrameCallback: { value: request, configurable: true },
    cancelVideoFrameCallback: { value: cancel },
  });
  return {
    video,
    request,
    cancel,
    callbacks,
    setSource: (value: string) => {
      source = value;
    },
    setPaused: (value: boolean) => {
      paused = value;
    },
    setSeeking: (value: boolean) => {
      seeking = value;
    },
    setReady: () => {
      readyState = HTMLMediaElement.HAVE_CURRENT_DATA;
    },
    present: () => {
      const entry = callbacks.entries().next().value;
      if (!entry) throw new Error("No video frame callback was registered");
      const [id, callback] = entry;
      callbacks.delete(id);
      act(() =>
        callback(performance.now(), {
          expectedDisplayTime: 0,
          height: 360,
          mediaTime: 0,
          presentationTime: 0,
          presentedFrames: 1,
          processingDuration: 0,
          width: 640,
        }),
      );
    },
  };
}

test("waits for the first presented video frame, not canplay or decoding alone", () => {
  const media = createVideo();
  const { result } = renderHook(() => useVideoFirstFrame(media.video, SOURCE));
  fireEvent.canPlay(media.video);
  expect(result.current).toBe(false);
  media.setReady();
  fireEvent.loadedData(media.video);
  act(() => vi.advanceTimersByTime(100));
  expect(result.current).toBe(false);
  media.present();
  expect(result.current).toBe(true);
});

test("reveals a paused video's already-decoded frame after two paint opportunities", () => {
  const media = createVideo();
  media.setPaused(true);
  media.setReady();
  const { result } = renderHook(() => useVideoFirstFrame(media.video, SOURCE));
  act(() => vi.advanceTimersByTime(16));
  expect(result.current).toBe(false);
  act(() => vi.advanceTimersByTime(16));
  expect(result.current).toBe(true);
  expect(media.cancel).toHaveBeenCalledWith(1);
});

test("uses the paint fallback when video frame callbacks are unavailable", () => {
  const media = createVideo();
  Object.defineProperty(media.video, "requestVideoFrameCallback", {
    value: undefined,
  });
  const { result } = renderHook(() => useVideoFirstFrame(media.video, SOURCE));
  media.setReady();
  fireEvent.loadedData(media.video);
  act(() => vi.advanceTimersByTime(32));
  expect(result.current).toBe(true);
});

test("resets for a new source and ignores callbacks left over from the old source", () => {
  const media = createVideo();
  const { result, rerender } = renderHook(
    ({ source }) => useVideoFirstFrame(media.video, source),
    { initialProps: { source: SOURCE } },
  );
  media.setReady();
  fireEvent.loadedData(media.video);
  const stale = media.callbacks.get(1);
  if (!stale) throw new Error("Frame callback did not register");
  rerender({ source: NEXT_SOURCE });
  expect(media.cancel).toHaveBeenCalledWith(1);
  act(() =>
    stale(0, {
      expectedDisplayTime: 0,
      height: 360,
      mediaTime: 0,
      presentationTime: 0,
      presentedFrames: 1,
      processingDuration: 0,
      width: 640,
    }),
  );
  expect(result.current).toBe(false);
  media.setSource(NEXT_SOURCE);
  fireEvent.loadedData(media.video);
  media.present();
  expect(result.current).toBe(true);
});

test("restores the poster on source reload or media error", () => {
  const media = createVideo();
  const { result } = renderHook(() => useVideoFirstFrame(media.video, SOURCE));
  media.setReady();
  fireEvent.loadedData(media.video);
  media.present();
  expect(result.current).toBe(true);
  fireEvent.loadStart(media.video);
  expect(result.current).toBe(false);
  fireEvent.loadedData(media.video);
  media.present();
  expect(result.current).toBe(true);
  fireEvent.error(media.video);
  expect(result.current).toBe(false);
});

test("does not reveal a frame while an initial seek is still pending", () => {
  const media = createVideo();
  media.setReady();
  media.setSeeking(true);
  const { result } = renderHook(() => useVideoFirstFrame(media.video, SOURCE));
  expect(media.request).not.toHaveBeenCalled();
  media.setSeeking(false);
  fireEvent.seeked(media.video);
  media.present();
  expect(result.current).toBe(true);
});

test("does not reintroduce the poster during ordinary playback seeks", () => {
  const media = createVideo();
  const { result } = renderHook(() => useVideoFirstFrame(media.video, SOURCE));
  media.setReady();
  fireEvent.loadedData(media.video);
  media.present();
  fireEvent.seeked(media.video);
  expect(result.current).toBe(true);
  expect(media.request).toHaveBeenCalledTimes(1);
});

test("cancels pending frame callbacks and paint fallbacks on unmount", () => {
  const media = createVideo();
  media.setPaused(true);
  media.setReady();
  const { unmount } = renderHook(() => useVideoFirstFrame(media.video, SOURCE));
  expect(vi.getTimerCount()).toBe(1);
  unmount();
  expect(media.cancel).toHaveBeenCalledWith(1);
  expect(vi.getTimerCount()).toBe(0);
});

test("keeps the poster visible until a video provider is available", () => {
  const { result } = renderHook(() => useVideoFirstFrame(null, SOURCE));
  expect(result.current).toBe(false);
});
