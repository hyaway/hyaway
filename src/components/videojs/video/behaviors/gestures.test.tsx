// Copyright 2026 hyAway contributors
// SPDX-License-Identifier: Apache-2.0
// @vitest-environment jsdom

import {
  Container,
  Controls,
  controlsFeature,
  createPlayer,
  playbackFeature,
} from "@videojs/react";
import { Video } from "@videojs/react/video";
import {
  act,
  cleanup,
  fireEvent,
  render,
  screen,
} from "@testing-library/react";
import { afterEach, beforeEach, expect, test, vi } from "vitest";
import { VideoGestures } from "./gestures";

const { Player } = createPlayer({
  features: [playbackFeature, controlsFeature],
});

beforeEach(() => {
  vi.useFakeTimers();
  vi.spyOn(HTMLMediaElement.prototype, "paused", "get").mockReturnValue(false);
});

afterEach(() => {
  cleanup();
  vi.restoreAllMocks();
  vi.useRealTimers();
});

function pointer(target: Element, type: string, clientX = 100) {
  const event = new MouseEvent(type, {
    bubbles: true,
    button: 0,
    clientX,
    clientY: 100,
  });
  Object.defineProperties(event, {
    pointerType: { value: "touch" },
    pointerId: { value: 1 },
    isPrimary: { value: true },
  });
  fireEvent(target, event);
}

test("touch reveals idle controls when playback gestures are disabled", async () => {
  const fullscreen = vi.fn();
  const { container } = render(
    <Player>
      <Container>
        <Video />
        <Controls.Root>
          <Controls.Content data-testid="controls">
            <button>Play</button>
          </Controls.Content>
        </Controls.Root>
        <VideoGestures disabled onFullscreenToggle={fullscreen} />
      </Container>
    </Player>,
  );
  const video = container.querySelector("video")!;
  const controls = screen.getByTestId("controls");
  fireEvent.play(video);
  await act(() => vi.advanceTimersByTimeAsync(2200));
  expect(controls.hasAttribute("data-visible")).toBe(false);

  pointer(video, "pointerdown");
  pointer(video, "pointerup");
  await act(() => vi.advanceTimersByTimeAsync(350));

  expect(controls.hasAttribute("data-visible")).toBe(true);
  expect(fullscreen).not.toHaveBeenCalled();
});

test("touch tap toggles play/pause anywhere on video when playback gestures are enabled", async () => {
  const fullscreen = vi.fn();
  const pauseSpy = vi
    .spyOn(HTMLMediaElement.prototype, "pause")
    .mockImplementation(() => {});
  const { container } = render(
    <Player>
      <Container>
        <Video />
        <Controls.Root>
          <Controls.Content data-testid="controls">
            <button>Play</button>
          </Controls.Content>
        </Controls.Root>
        <VideoGestures disabled={false} onFullscreenToggle={fullscreen} />
      </Container>
    </Player>,
  );
  const video = container.querySelector("video")!;
  fireEvent.play(video);

  pointer(video, "pointerdown", 10);
  pointer(video, "pointerup", 10);
  await act(() => vi.advanceTimersByTimeAsync(350));

  expect(pauseSpy).toHaveBeenCalledTimes(1);
  expect(fullscreen).not.toHaveBeenCalled();
});
