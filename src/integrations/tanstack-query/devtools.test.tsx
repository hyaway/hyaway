// Copyright 2026 hyAway contributors
// SPDX-License-Identifier: Apache-2.0
// @vitest-environment jsdom

import { useEffect } from "react";
import { cleanup, render, screen } from "@testing-library/react";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import queryDevtools from "./devtools";
import type { TanStackDevtoolsReactPlugin } from "@tanstack/react-devtools";

const { mountPanel, unmountPanel } = vi.hoisted(() => ({
  mountPanel: vi.fn(),
  unmountPanel: vi.fn(),
}));

vi.mock("@tanstack/react-query-devtools", () => ({
  ReactQueryDevtoolsPanel: function QueryPanel() {
    useEffect(() => {
      mountPanel();
      return unmountPanel;
    }, []);
    return <div>Query inspector</div>;
  },
}));

function renderPlugin(devtoolsOpen: boolean) {
  const plugin: TanStackDevtoolsReactPlugin = queryDevtools;
  return typeof plugin.render === "function"
    ? plugin.render(document.createElement("div"), {
        devtoolsOpen,
        theme: "dark",
      })
    : plugin.render;
}

describe("Query devtools plugin", () => {
  beforeEach(() => {
    vi.clearAllMocks();
  });

  afterEach(cleanup);

  it("does not mount the inspector while the toolbox is closed", () => {
    render(renderPlugin(false));

    expect(screen.queryByText("Query inspector")).toBeNull();
    expect(mountPanel).not.toHaveBeenCalled();
  });

  it("unmounts the inspector on close and mounts it again on reopen", () => {
    const { rerender } = render(renderPlugin(true));
    expect(screen.getByText("Query inspector")).toBeDefined();
    expect(mountPanel).toHaveBeenCalledTimes(1);

    rerender(renderPlugin(false));
    expect(screen.queryByText("Query inspector")).toBeNull();
    expect(unmountPanel).toHaveBeenCalledTimes(1);

    rerender(renderPlugin(true));
    expect(screen.getByText("Query inspector")).toBeDefined();
    expect(mountPanel).toHaveBeenCalledTimes(2);
  });
});
