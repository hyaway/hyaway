// Copyright 2026 hyAway contributors
// SPDX-License-Identifier: Apache-2.0
// @vitest-environment jsdom

import { VideoPlayer } from "@videojs/react/video";
import { cleanup, render } from "@testing-library/react";
import { afterEach, expect, test } from "vitest";
import { VideoSkin } from "../skin";
import { Poster } from "./video-feedback";

afterEach(cleanup);

test("hides the empty poster image and keeps poster non-interactive", () => {
  const { container } = render(
    <VideoPlayer>
      <Poster />
    </VideoPlayer>,
  );

  const img = container.querySelector("img");
  expect(img).not.toBeNull();
  expect(img?.getAttribute("src")).toBeNull();
  expect(img?.getAttribute("srcset")).toBeNull();
  expect(img?.className).toContain("[&:not([src]):not([srcset])]:invisible");
  expect(img?.parentElement?.className).toContain("pointer-events-none");
});

test("video skin does not draw a frame border", () => {
  const { container } = render(
    <VideoPlayer>
      <VideoSkin />
    </VideoPlayer>,
  );

  const skin = container.querySelector(".media-skin");
  expect(skin).not.toBeNull();
  expect(skin?.className).not.toContain("after:border");
  expect(skin?.className).not.toContain("--media-frame-border");
});
