// Copyright 2026 hyAway contributors
// SPDX-License-Identifier: Apache-2.0
// @vitest-environment jsdom

import { act, cleanup, fireEvent, renderHook } from "@testing-library/react";
import { afterEach, beforeEach, expect, test, vi } from "vitest";
import { useProgressiveImageSource } from "./use-progressive-image-source";

const { notifyError } = vi.hoisted(() => ({
  notifyError: vi.fn<
    (
      message: string,
      options: {
        description: string;
        action: { label: string; onClick: () => void };
      },
    ) => void
  >(),
}));
vi.mock("sonner", () => ({ toast: { error: notifyError } }));

const images: Array<HTMLImageElement> = [];
const decodes: Array<Promise<void>> = [];
const finishDecodes: Array<() => void> = [];
const failDecodes: Array<(reason: unknown) => void> = [];

beforeEach(() => {
  vi.useFakeTimers();
  vi.clearAllMocks();
  images.length = 0;
  decodes.length = 0;
  finishDecodes.length = 0;
  failDecodes.length = 0;
  vi.stubGlobal("devicePixelRatio", 1);
  vi.stubGlobal(
    "Image",
    vi.fn(function () {
      const image = document.createElement("img");
      const decoded = new Promise<void>((resolve, reject) => {
        finishDecodes.push(resolve);
        failDecodes.push(reject);
      });
      Object.defineProperty(image, "decode", { value: () => decoded });
      images.push(image);
      decodes.push(decoded);
      return image;
    }),
  );
});

afterEach(async () => {
  cleanup();
  await act(async () => {
    for (const finish of finishDecodes) finish();
    await Promise.allSettled(decodes);
  });
  vi.useRealTimers();
  vi.unstubAllGlobals();
});

function setup(
  overrides: Partial<Parameters<typeof useProgressiveImageSource>[0]> = {},
) {
  const options: Parameters<typeof useProgressiveImageSource>[0] = {
    fileId: 42,
    originalUrl: "/original-42.png",
    width: 4000,
    height: 2000,
    optimizedImage: {
      url: "/optimized-42.webp",
      width: 1000,
      height: 500,
      onLoad: vi.fn(),
      onError: vi.fn(),
    },
    onOriginalLoad: vi.fn(),
    onOriginalError: vi.fn(),
    ...overrides,
  };
  return {
    ...renderHook((props) => useProgressiveImageSource(props), {
      initialProps: options,
    }),
    options,
  };
}

async function finishImage(index: number) {
  fireEvent.load(images[index]);
  await act(() => {
    finishDecodes[index]();
    return decodes[index];
  });
}

test("waits exactly 150 ms before starting a high-priority scheduled detail load", () => {
  const { result } = setup();
  act(() => result.current.scheduleDetail(0.8));
  expect(result.current.isDetailLoading).toBe(false);
  act(() => vi.advanceTimersByTime(149));
  expect(images).toHaveLength(0);
  act(() => vi.advanceTimersByTime(1));
  expect(images).toHaveLength(1);
  expect(images[0].fetchPriority).toBe("high");
  expect(result.current.isDetailLoading).toBe(true);
});

test("loads only the latest settled level rather than the highest transient demand", () => {
  const { result } = setup({
    checkpoints: [detailCheckpoint("half", 2000, 1000)],
  });
  act(() => result.current.scheduleDetail(0.3, true));
  act(() => vi.advanceTimersByTime(100));
  act(() => result.current.scheduleDetail(1, true));
  act(() => vi.advanceTimersByTime(100));
  act(() => result.current.scheduleDetail(0.4, true));
  act(() => vi.advanceTimersByTime(149));
  expect(images).toHaveLength(0);
  act(() => vi.advanceTimersByTime(1));
  expect(images).toHaveLength(1);
  expect(images[0].getAttribute("src")).toBe("/half.webp");
});

test("drops a queued upgrade when zoom returns within the preview budget", () => {
  const { result } = setup();
  act(() => result.current.scheduleDetail(1));
  act(() => vi.advanceTimersByTime(100));
  act(() => result.current.scheduleDetail(0.1));
  act(() => vi.advanceTimersByTime(150));
  expect(images).toHaveLength(0);
});

test("does not postpone settled loading for unchanged scale notifications", () => {
  const { result } = setup();
  act(() => result.current.scheduleDetail(1));
  act(() => vi.advanceTimersByTime(100));
  act(() => result.current.scheduleDetail(1));
  act(() => vi.advanceTimersByTime(50));
  expect(images).toHaveLength(1);
});

test("does not start a second quiet period for a delayed duplicate zoom notification", async () => {
  const { result } = setup();
  act(() => result.current.scheduleDetail(1));
  act(() => vi.advanceTimersByTime(150));
  act(() => result.current.scheduleDetail(1));
  await finishImage(0);
  expect(result.current.url).toBe("/original-42.png");
});

test.each(["navigation", "demotion", "unmount"])(
  "cancels queued requests on %s",
  (event) => {
    const { result, options, rerender, unmount } = setup();
    act(() => result.current.scheduleDetail(1));
    if (event === "navigation") rerender({ ...options, fileId: 43 });
    else if (event === "demotion") rerender({ ...options, enabled: false });
    else unmount();
    act(() => vi.advanceTimersByTime(1000));
    expect(images).toHaveLength(0);
  },
);

test("O bypasses the wait and prevents queued levels from starting later", () => {
  const { result } = setup({
    checkpoints: [detailCheckpoint("half", 2000, 1000)],
  });
  act(() => result.current.scheduleDetail(0.3, true));
  act(() => vi.advanceTimersByTime(100));
  act(() => result.current.requestOriginal());
  expect(images[0].getAttribute("src")).toBe("/original-42.png");
  act(() => vi.advanceTimersByTime(1000));
  expect(images).toHaveLength(1);
});

test("explicit detail commands use their own target immediately, not an earlier queued target", () => {
  const { result } = setup({
    checkpoints: [detailCheckpoint("half", 2000, 1000)],
  });
  act(() => result.current.scheduleDetail(1));
  act(() => result.current.requestDetail(0.3, true));
  expect(images[0].getAttribute("src")).toBe("/half.webp");
  act(() => vi.advanceTimersByTime(1000));
  expect(images).toHaveLength(1);
});

test("holds a decoded source handoff until a new zoom gesture settles", async () => {
  const { result } = setup({
    checkpoints: [detailCheckpoint("half", 2000, 1000)],
  });
  act(() => result.current.requestDetail(0.3));
  act(() => result.current.scheduleDetail(0.4));
  await finishImage(0);
  expect(result.current.url).toBe("/optimized-42.webp");
  act(() => vi.advanceTimersByTime(149));
  expect(result.current.url).toBe("/optimized-42.webp");
  act(() => vi.advanceTimersByTime(1));
  expect(result.current.url).toBe("/half.webp");
  expect(images).toHaveLength(1);
});

test("does not install a decoded lower level that the final zoom has already outgrown", async () => {
  const { result } = setup({
    checkpoints: [detailCheckpoint("half", 2000, 1000)],
  });
  act(() => result.current.requestDetail(0.3));
  act(() => result.current.scheduleDetail(1));
  await finishImage(0);
  act(() => vi.advanceTimersByTime(150));
  expect(result.current.url).toBe("/optimized-42.webp");
  expect(images[1].getAttribute("src")).toBe("/original-42.png");
  await finishImage(1);
  expect(result.current.url).toBe("/original-42.png");
});

test("clears queued detail on explicit Fit without starting a load", () => {
  const { result } = setup();
  act(() => result.current.scheduleDetail(1));
  act(() => result.current.cancelScheduledDetail());
  act(() => vi.advanceTimersByTime(1000));
  expect(images).toHaveLength(0);
});

test("does not automatically retry a failed level when zoom settles again", () => {
  const { result } = setup();
  act(() => result.current.requestOriginal());
  fireEvent.error(images[0]);
  act(() => result.current.scheduleDetail(1));
  act(() => vi.advanceTimersByTime(150));
  expect(images).toHaveLength(1);
  act(() => notifyError.mock.lastCall?.[1].action.onClick());
  expect(images).toHaveLength(2);
});

test("stays optimized at fit and does not load the original on an idle timer", () => {
  const { result } = setup();
  act(() => {
    result.current.requestDetail(0.1);
    result.current.requestDetail(0.25);
    vi.advanceTimersByTime(60_000);
  });
  expect(images).toHaveLength(0);
  expect(result.current.url).toBe("/optimized-42.webp");
});

test("loads once on detail demand and keeps optimized pixels until original decoding finishes", async () => {
  const { result, options, rerender } = setup();
  act(() => {
    result.current.requestDetail(0.3);
    result.current.requestDetail(0.8);
  });
  expect(images).toHaveLength(1);
  expect(images[0].getAttribute("src")).toBe("/original-42.png");
  expect(images[0].decoding).toBe("async");
  fireEvent.load(images[0]);
  expect(options.onOriginalLoad).toHaveBeenCalledOnce();
  expect(result.current.url).toBe("/optimized-42.webp");
  await act(() => {
    finishDecodes[0]();
    return decodes[0];
  });
  expect(result.current.url).toBe("/original-42.png");
  expect(result.current.originalReady).toBe(true);
  act(() => result.current.requestDetail(0.1));
  rerender({
    ...options,
    optimizedImage: {
      url: "/another-optimized.webp",
      width: 1200,
      height: 600,
      onLoad: vi.fn(),
      onError: vi.fn(),
    },
  });
  expect(result.current.url).toBe("/original-42.png");
  expect(images).toHaveLength(1);
});

test("accounts for device pixels when determining the detail budget", () => {
  vi.stubGlobal("devicePixelRatio", 2);
  const { result } = setup();
  act(() => result.current.requestDetail(0.125));
  expect(images).toHaveLength(0);
  act(() => result.current.requestDetail(0.2));
  expect(images).toHaveLength(1);
});

test("cancels old work and ignores late decode results after navigating", async () => {
  const { result, options, rerender } = setup();
  act(() => result.current.requestDetail(1));
  fireEvent.load(images[0]);
  const next = {
    ...options,
    fileId: 43,
    originalUrl: "/original-43.png",
    optimizedImage: {
      url: "/optimized-43.webp",
      width: 1000,
      height: 500,
      onLoad: vi.fn(),
      onError: vi.fn(),
    },
  };
  rerender(next);
  expect(images[0].getAttribute("src")).toBeNull();
  expect(images[0].onload).toBeNull();
  await act(() => {
    finishDecodes[0]();
    return decodes[0];
  });
  expect(result.current.url).toBe("/optimized-43.webp");
  act(() => result.current.requestDetail(1));
  await finishImage(1);
  expect(result.current.url).toBe("/original-43.png");
  rerender(options);
  expect(result.current.url).toBe("/optimized-42.webp");
  expect(images).toHaveLength(2);
});

test("keeps the optimized image on failure and offers an explicit retry", async () => {
  const { result, options } = setup();
  act(() => result.current.requestOriginal());
  fireEvent.error(images[0]);
  expect(result.current.url).toBe("/optimized-42.webp");
  expect(options.onOriginalError).toHaveBeenCalledOnce();
  expect(notifyError).toHaveBeenCalledWith(
    "Could not load original image",
    expect.objectContaining({
      action: expect.objectContaining({ label: "Retry" }),
    }),
  );
  act(() => vi.advanceTimersByTime(60_000));
  expect(images).toHaveLength(1);
  act(() => notifyError.mock.lastCall?.[1].action.onClick());
  expect(images).toHaveLength(2);
  await finishImage(1);
  expect(result.current.url).toBe("/original-42.png");
});

test("reports decode failures without discarding the optimized source", async () => {
  const { result, options } = setup();
  act(() => result.current.requestOriginal());
  fireEvent.load(images[0]);
  await act(async () => {
    failDecodes[0](new DOMException("Decode failed", "EncodingError"));
    await Promise.allSettled([decodes[0]]);
  });
  expect(result.current.url).toBe("/optimized-42.webp");
  expect(options.onOriginalError).toHaveBeenCalledOnce();
  expect(notifyError).toHaveBeenCalledOnce();
});

test("ignores an old error toast's retry after navigating to another file", () => {
  const { result, options, rerender } = setup();
  act(() => result.current.requestOriginal());
  fireEvent.error(images[0]);
  const retry = notifyError.mock.lastCall?.[1].action.onClick;
  rerender({
    ...options,
    fileId: 43,
    originalUrl: "/original-43.png",
    optimizedImage: {
      url: "/optimized-43.webp",
      width: 1000,
      height: 500,
      onLoad: vi.fn(),
      onError: vi.fn(),
    },
  });
  act(() => retry?.());
  expect(images).toHaveLength(1);
  expect(result.current.url).toBe("/optimized-43.webp");
});

test("retries a refreshed original URL without restarting the optimized view", async () => {
  const { result, options, rerender } = setup();
  act(() => result.current.requestOriginal());
  fireEvent.load(images[0]);
  rerender({ ...options, originalUrl: "/original-42.png?auth=new" });
  expect(images).toHaveLength(2);
  expect(images[0].getAttribute("src")).toBeNull();
  expect(images[1].getAttribute("src")).toBe("/original-42.png?auth=new");
  expect(result.current.url).toBe("/optimized-42.webp");
  await finishImage(1);
  expect(result.current.url).toBe("/original-42.png?auth=new");
});

test("releases an outstanding original request when unmounted", () => {
  const { result, unmount } = setup();
  act(() => result.current.requestOriginal());
  unmount();
  expect(images[0].getAttribute("src")).toBeNull();
  expect(images[0].onload).toBeNull();
  expect(images[0].onerror).toBeNull();
});

test("does not request originals while disabled, including explicit detail commands", () => {
  const { result } = setup({ enabled: false });
  act(() => {
    result.current.requestOriginal();
    result.current.requestDetail(1);
  });
  expect(images).toHaveLength(0);
  expect(result.current.url).toBe("/optimized-42.webp");
});

test("cancels unfinished detail when disabled and does not restart it on reactivation", async () => {
  const { result, options, rerender } = setup();
  act(() => result.current.requestDetail(1));
  fireEvent.load(images[0]);
  rerender({ ...options, enabled: false });
  expect(images[0].getAttribute("src")).toBeNull();
  await act(() => {
    finishDecodes[0]();
    return decodes[0];
  });
  expect(result.current.url).toBe("/optimized-42.webp");
  rerender({ ...options, enabled: true });
  expect(images).toHaveLength(1);
  expect(result.current.isDetailLoading).toBe(false);
});

test("retains decoded original pixels while disabled without fetching again on reactivation", async () => {
  const { result, options, rerender } = setup();
  act(() => result.current.requestOriginal());
  await finishImage(0);
  rerender({ ...options, enabled: false });
  expect(result.current.url).toBe("/original-42.png");
  rerender({ ...options, enabled: true });
  expect(result.current.url).toBe("/original-42.png");
  expect(images).toHaveLength(1);
});

test("reports loading status and retries a failed request only on explicit demand", async () => {
  const { result } = setup();
  act(() => result.current.requestOriginal());
  expect(result.current.isDetailLoading).toBe(true);
  fireEvent.error(images[0]);
  expect(result.current.isDetailLoading).toBe(false);
  act(() => result.current.requestDetail(1));
  expect(images).toHaveLength(1);
  act(() => result.current.requestOriginal());
  expect(images).toHaveLength(2);
  expect(result.current.isDetailLoading).toBe(true);
  await finishImage(1);
  expect(result.current.isDetailLoading).toBe(false);
});

test.each([{ optimizedImage: undefined }, { width: undefined }])(
  "uses ordinary loading when progressive geometry is unavailable: %o",
  (overrides) => {
    const { result } = setup(overrides);
    act(() => result.current.requestDetail(1));
    expect(result.current.url).toBe("/original-42.png");
    expect(images).toHaveLength(0);
  },
);

function detailCheckpoint(key: string, width: number, height: number) {
  return {
    key,
    width,
    height,
    url: `/${key}.webp`,
    onLoad: vi.fn(),
    onError: vi.fn(),
  };
}

test("loads an intermediate only on demand, then upgrades without downgrading at fit", async () => {
  const checkpoint = detailCheckpoint("half", 2000, 1000);
  const { result } = setup({ checkpoints: [checkpoint] });
  expect(images).toHaveLength(0);
  act(() => result.current.requestDetail(0.1, true));
  expect(images[0].getAttribute("src")).toBe("/half.webp");
  expect(result.current.url).toBe("/optimized-42.webp");
  expect(result.current.isDetailLoading).toBe(true);
  fireEvent.load(images[0]);
  expect(result.current.url).toBe("/optimized-42.webp");
  await act(() => {
    finishDecodes[0]();
    return decodes[0];
  });
  expect(result.current.url).toBe("/half.webp");
  expect(result.current.decodedReady).toBe(true);
  expect(result.current.originalReady).toBe(false);
  expect(checkpoint.onLoad).toHaveBeenCalledOnce();
  act(() => result.current.requestDetail(0.6));
  expect(images[1].getAttribute("src")).toBe("/original-42.png");
  expect(result.current.url).toBe("/half.webp");
  await finishImage(1);
  act(() => result.current.requestDetail(0.1, true));
  expect(result.current.url).toBe("/original-42.png");
  expect(images).toHaveLength(2);
});

test("selects among multiple checkpoints and skips levels already below demand", async () => {
  const { result } = setup({
    checkpoints: [
      detailCheckpoint("quarter", 1500, 750),
      detailCheckpoint("half", 2000, 1000),
    ],
  });
  act(() => result.current.requestDetail(0.45));
  expect(images).toHaveLength(1);
  expect(images[0].getAttribute("src")).toBe("/half.webp");
  await finishImage(0);
  act(() => result.current.requestDetail(0.3, true));
  expect(images).toHaveLength(1);
  expect(result.current.url).toBe("/half.webp");
});

test.each(["deep zoom", "explicit original"])(
  "bypasses checkpoints for %s",
  (input) => {
    const { result } = setup({
      checkpoints: [detailCheckpoint("half", 2000, 1000)],
    });
    act(() =>
      input === "deep zoom"
        ? result.current.requestDetail(1)
        : result.current.requestOriginal(),
    );
    expect(images).toHaveLength(1);
    expect(images[0].getAttribute("src")).toBe("/original-42.png");
  },
);

test("uses DPR and pixel rounding tolerance at a checkpoint boundary", () => {
  vi.stubGlobal("devicePixelRatio", 2);
  const { result } = setup({
    checkpoints: [detailCheckpoint("half", 2000, 1000)],
  });
  act(() => result.current.requestDetail(0.25));
  expect(images[0].getAttribute("src")).toBe("/half.webp");
  act(() => result.current.requestDetail(0.26));
  expect(images[0].getAttribute("src")).toBeNull();
  expect(images[1].getAttribute("src")).toBe("/original-42.png");
});

test("cancels a superseded intermediate and ignores its late decoding", async () => {
  const { result } = setup({
    checkpoints: [detailCheckpoint("half", 2000, 1000)],
  });
  act(() => result.current.requestDetail(0.3));
  fireEvent.load(images[0]);
  act(() => result.current.requestOriginal());
  expect(images[0].onload).toBeNull();
  await act(() => {
    finishDecodes[0]();
    return decodes[0];
  });
  expect(result.current.url).toBe("/optimized-42.webp");
  await finishImage(1);
  expect(result.current.url).toBe("/original-42.png");
});

test("keeps an intermediate after original failure, with retry and no automatic retry loop", async () => {
  const { result } = setup({
    checkpoints: [detailCheckpoint("half", 2000, 1000)],
  });
  act(() => result.current.requestDetail(0.3));
  await finishImage(0);
  act(() => result.current.requestDetail(1));
  fireEvent.error(images[1]);
  act(() => result.current.requestDetail(1));
  expect(images).toHaveLength(2);
  expect(result.current.url).toBe("/half.webp");
  expect(result.current.isDetailLoading).toBe(false);
  act(() => notifyError.mock.lastCall?.[1].action.onClick());
  await finishImage(2);
  expect(result.current.url).toBe("/original-42.png");
});

test("retains the preview on intermediate failure, supports retry, and still allows direct original", async () => {
  const checkpoint = detailCheckpoint("half", 2000, 1000);
  const { result } = setup({ checkpoints: [checkpoint] });
  act(() => result.current.requestDetail(0.3));
  fireEvent.error(images[0]);
  expect(checkpoint.onError).toHaveBeenCalledOnce();
  expect(notifyError).toHaveBeenCalledWith(
    "Could not load image detail",
    expect.anything(),
  );
  act(() => result.current.requestDetail(0.4, true));
  expect(images).toHaveLength(1);
  act(() => notifyError.mock.lastCall?.[1].action.onClick());
  await finishImage(1);
  expect(result.current.url).toBe("/half.webp");
  act(() => result.current.requestOriginal());
  expect(images[2].getAttribute("src")).toBe("/original-42.png");
});

test("cancels pending intermediate detail on demotion but retains decoded detail", async () => {
  const { result, options, rerender } = setup({
    checkpoints: [detailCheckpoint("half", 2000, 1000)],
  });
  act(() => result.current.requestDetail(0.3));
  rerender({ ...options, enabled: false });
  expect(images[0].getAttribute("src")).toBeNull();
  rerender(options);
  expect(images).toHaveLength(1);
  act(() => result.current.requestDetail(0.3, true));
  await finishImage(1);
  rerender({ ...options, enabled: false });
  rerender(options);
  expect(result.current.url).toBe("/half.webp");
  expect(images).toHaveLength(2);
});

test("ignores an older checkpoint toast after a newer request fails", () => {
  const { result } = setup({
    checkpoints: [detailCheckpoint("half", 2000, 1000)],
  });
  act(() => result.current.requestDetail(0.3));
  fireEvent.error(images[0]);
  const oldRetry = notifyError.mock.lastCall?.[1].action.onClick;
  act(() => result.current.requestOriginal());
  fireEvent.error(images[1]);
  act(() => oldRetry?.());
  expect(images).toHaveLength(2);
  act(() => notifyError.mock.lastCall?.[1].action.onClick());
  expect(images).toHaveLength(3);
  expect(images[2].getAttribute("src")).toBe("/original-42.png");
});
