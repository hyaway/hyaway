// Copyright 2026 hyAway contributors
// SPDX-License-Identifier: Apache-2.0
// @vitest-environment jsdom

import { act, cleanup, fireEvent, render } from "@testing-library/react";
import { useRef } from "react";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import {
  OVERLAY_CONTROLS_MOUSE_IDLE_MS,
  OVERLAY_CONTROLS_TOUCH_DOUBLE_TAP_WINDOW_MS,
  OVERLAY_CONTROLS_TOUCH_IDLE_MS,
  OVERLAY_CONTROLS_ZOOM_SETTLE_MS,
  useOverlayControlsVisibility,
} from "./use-overlay-controls-visibility";

function TestHarness({
  isActive = true,
  isGestureActive = false,
  expanded = false,
}: {
  isActive?: boolean;
  isGestureActive?: boolean;
  expanded?: boolean;
}) {
  const controlsRef = useRef<HTMLDivElement>(null);
  const { isVisible, viewportProps, controlsProps } =
    useOverlayControlsVisibility({
      isActive,
      isGestureActive,
      controlsRef,
    });

  return (
    <div data-testid="viewport" {...viewportProps}>
      <div
        ref={controlsRef}
        data-testid="controls"
        data-viewer-controls="overlay"
        data-visible={String(isVisible)}
        {...controlsProps}
      >
        <button
          type="button"
          data-testid="action"
          aria-expanded={expanded ? "true" : "false"}
        >
          Action
        </button>
      </div>
    </div>
  );
}

describe("useOverlayControlsVisibility", () => {
  beforeEach(() => {
    vi.useFakeTimers();
  });

  afterEach(() => {
    cleanup();
    vi.useRealTimers();
  });

  it("fades out after mouse idle timeout and wakes on mouse movement", () => {
    const { getByTestId } = render(<TestHarness />);
    const viewport = getByTestId("viewport");
    const controls = getByTestId("controls");

    expect(controls.dataset.visible).toBe("true");

    act(() => {
      vi.advanceTimersByTime(OVERLAY_CONTROLS_MOUSE_IDLE_MS);
    });
    expect(controls.dataset.visible).toBe("false");

    fireEvent.pointerMove(viewport, {
      pointerType: "mouse",
      clientX: 130,
      clientY: 100,
    });
    expect(controls.dataset.visible).toBe("true");
  });

  it("hides immediately when mouse leaves viewport and wakes immediately on re-enter", () => {
    const { getByTestId } = render(<TestHarness />);
    const viewport = getByTestId("viewport");
    const controls = getByTestId("controls");

    fireEvent.pointerLeave(viewport, { pointerType: "mouse" });
    expect(controls.dataset.visible).toBe("false");

    fireEvent.pointerEnter(viewport, {
      pointerType: "mouse",
      clientX: 10,
      clientY: 10,
    });
    expect(controls.dataset.visible).toBe("true");
  });

  it("does not wake hidden controls on touch swipes, but wakes on touch tap with 4s idle", () => {
    const { getByTestId, rerender } = render(<TestHarness />);
    const viewport = getByTestId("viewport");
    const controls = getByTestId("controls");

    act(() => {
      vi.advanceTimersByTime(OVERLAY_CONTROLS_MOUSE_IDLE_MS);
    });
    expect(controls.dataset.visible).toBe("false");

    // Touch swipe (gesture becomes active during pointer press) does not wake controls
    fireEvent.pointerDown(viewport, { pointerType: "touch" });
    rerender(<TestHarness isGestureActive />);
    rerender(<TestHarness isGestureActive={false} />);
    fireEvent.pointerUp(viewport, { pointerType: "touch" });
    expect(controls.dataset.visible).toBe("false");

    // Touch pan (> 10px movement without swipe session) does not wake controls
    fireEvent.pointerDown(viewport, {
      pointerType: "touch",
      clientX: 100,
      clientY: 100,
    });
    fireEvent.pointerUp(viewport, {
      pointerType: "touch",
      clientX: 160,
      clientY: 120,
    });
    expect(controls.dataset.visible).toBe("false");

    // Double-tap while hidden waits until zoom settles before showing
    fireEvent.pointerDown(viewport, {
      pointerType: "touch",
      clientX: 100,
      clientY: 100,
    });
    fireEvent.pointerUp(viewport, {
      pointerType: "touch",
      clientX: 101,
      clientY: 100,
    });
    fireEvent.pointerDown(viewport, {
      pointerType: "touch",
      clientX: 101,
      clientY: 100,
    });
    fireEvent.pointerUp(viewport, {
      pointerType: "touch",
      clientX: 101,
      clientY: 100,
    });
    act(() => {
      vi.advanceTimersByTime(OVERLAY_CONTROLS_ZOOM_SETTLE_MS - 1);
    });
    expect(controls.dataset.visible).toBe("false");

    act(() => {
      vi.advanceTimersByTime(1);
    });
    expect(controls.dataset.visible).toBe("true");

    // Let it fade back out before testing single tap
    act(() => {
      vi.advanceTimersByTime(OVERLAY_CONTROLS_TOUCH_IDLE_MS);
    });
    expect(controls.dataset.visible).toBe("false");

    // Single touch tap wakes controls for 4s
    fireEvent.pointerDown(viewport, {
      pointerType: "touch",
      clientX: 100,
      clientY: 100,
    });
    fireEvent.pointerUp(viewport, {
      pointerType: "touch",
      clientX: 102,
      clientY: 101,
    });
    act(() => {
      vi.advanceTimersByTime(OVERLAY_CONTROLS_TOUCH_DOUBLE_TAP_WINDOW_MS);
    });
    expect(controls.dataset.visible).toBe("true");

    // Double-tap while already visible keeps controls visible
    fireEvent.pointerDown(viewport, { pointerType: "touch" });
    fireEvent.pointerUp(viewport, { pointerType: "touch" });
    fireEvent.pointerDown(viewport, { pointerType: "touch" });
    fireEvent.pointerUp(viewport, { pointerType: "touch" });
    expect(controls.dataset.visible).toBe("true");

    act(() => {
      vi.advanceTimersByTime(OVERLAY_CONTROLS_MOUSE_IDLE_MS);
    });
    expect(controls.dataset.visible).toBe("true");

    act(() => {
      vi.advanceTimersByTime(
        OVERLAY_CONTROLS_TOUCH_IDLE_MS - OVERLAY_CONTROLS_MOUSE_IDLE_MS,
      );
    });
    expect(controls.dataset.visible).toBe("false");
  });

  it("keeps controls locked visible while hovered, focused, or menu is expanded", () => {
    const { getByTestId, rerender } = render(<TestHarness />);
    const controls = getByTestId("controls");
    const action = getByTestId("action");

    // Hover lock
    fireEvent.pointerEnter(controls, { pointerType: "mouse" });
    act(() => {
      vi.advanceTimersByTime(OVERLAY_CONTROLS_MOUSE_IDLE_MS * 2);
    });
    expect(controls.dataset.visible).toBe("true");

    fireEvent.pointerLeave(controls, { pointerType: "mouse" });
    act(() => {
      vi.advanceTimersByTime(OVERLAY_CONTROLS_MOUSE_IDLE_MS);
    });
    expect(controls.dataset.visible).toBe("false");

    // Focus lock (keyboard focus)
    act(() => {
      action.focus();
    });
    expect(controls.dataset.visible).toBe("true");
    act(() => {
      vi.advanceTimersByTime(OVERLAY_CONTROLS_MOUSE_IDLE_MS * 2);
    });
    expect(controls.dataset.visible).toBe("true");

    act(() => {
      action.blur();
    });
    act(() => {
      vi.advanceTimersByTime(OVERLAY_CONTROLS_MOUSE_IDLE_MS);
    });
    expect(controls.dataset.visible).toBe("false");

    // Expanded menu lock
    rerender(<TestHarness expanded />);
    fireEvent.pointerEnter(controls, { pointerType: "mouse" });
    fireEvent.pointerLeave(controls, { pointerType: "mouse" });
    act(() => {
      vi.advanceTimersByTime(OVERLAY_CONTROLS_MOUSE_IDLE_MS * 2);
    });
    expect(controls.dataset.visible).toBe("true");
  });

  it("does not wake controls on mouse move during active gesture", () => {
    const { getByTestId } = render(<TestHarness isGestureActive />);
    const viewport = getByTestId("viewport");
    const controls = getByTestId("controls");

    act(() => {
      vi.advanceTimersByTime(OVERLAY_CONTROLS_MOUSE_IDLE_MS);
    });
    expect(controls.dataset.visible).toBe("false");

    fireEvent.pointerMove(viewport, {
      pointerType: "mouse",
      clientX: 100,
      clientY: 100,
    });
    fireEvent.pointerMove(viewport, {
      pointerType: "mouse",
      clientX: 250,
      clientY: 100,
    });
    expect(controls.dataset.visible).toBe("false");
  });
});
