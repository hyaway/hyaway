// Copyright 2026 hyAway contributors
// SPDX-License-Identifier: Apache-2.0
// @vitest-environment jsdom

import {
  act,
  cleanup,
  fireEvent,
  render,
  renderHook,
  screen,
  waitFor,
  within,
} from "@testing-library/react";
import { afterEach, expect, test, vi } from "vitest";
import { RightSidebar } from "./right-sidebar";
import {
  RightSidebarPortal,
  RightSidebarProvider,
} from "./right-sidebar-portal";
import { useSidebarSide } from "@/stores/sidebar-store";
import { isInOpenOverlay } from "@/lib/keyboard-utils";

vi.mock("@/hooks/use-mobile", () => ({ useIsMobile: () => false }));

afterEach(() => {
  cleanup();
  Reflect.deleteProperty(document, "fullscreenElement");
});

test.each([false, true])(
  "opens the existing sidebar drawer on desktop (native fullscreen=%s)",
  async (fullscreen) => {
    const fullscreenRoot = document.createElement("div");
    if (fullscreen) {
      document.body.append(fullscreenRoot);
      Object.defineProperty(document, "fullscreenElement", {
        configurable: true,
        get: () => fullscreenRoot,
      });
    }
    const state = renderHook(() => useSidebarSide("right"));
    act(() => {
      state.result.current.setMobileOpen(false);
      state.result.current.setDesktopOpen(true);
    });
    render(
      <RightSidebarProvider>
        <RightSidebarPortal>
          <h2>Existing file tags</h2>
        </RightSidebarPortal>
        <RightSidebar />
      </RightSidebarProvider>,
    );
    expect(screen.queryByRole("dialog")).toBeNull();
    expect(isInOpenOverlay(document.body)).toBe(false);

    act(() => state.result.current.setMobileOpen(true));
    const drawer = await screen.findByRole("dialog", { name: "Sidebar" });
    expect(within(drawer).getByText("Existing file tags")).toBeTruthy();
    expect(isInOpenOverlay(document.body)).toBe(true);
    if (fullscreen) expect(fullscreenRoot.contains(drawer)).toBe(true);

    fireEvent.keyDown(drawer, { key: "Escape" });
    await waitFor(() => expect(screen.queryByRole("dialog")).toBeNull());
    expect(state.result.current.mobileOpen).toBe(false);
    expect(
      screen
        .getByText("Existing file tags")
        .closest('[data-slot="sidebar-container"]'),
    ).toBeTruthy();
    expect(isInOpenOverlay(document.body)).toBe(false);
    fullscreenRoot.remove();
  },
);
