// Copyright 2026 hyAway contributors
// SPDX-License-Identifier: Apache-2.0
// @vitest-environment jsdom

import {
  act,
  cleanup,
  fireEvent,
  render,
  screen,
} from "@testing-library/react";
import { useState } from "react";
import { afterEach, beforeEach, expect, test, vi } from "vitest";
import {
  ContextMenu,
  ContextMenuButtonTrigger,
  ContextMenuContent,
  ContextMenuItem,
  ContextMenuSub,
  ContextMenuSubContent,
  ContextMenuSubTrigger,
} from "@/components/ui-primitives/context-menu";
import { useReviewKeyboardShortcuts } from "./use-review-keyboard-shortcuts";

const settings = vi.hoisted(() => ({ enabled: true }));
vi.mock("@/stores/review-settings-store", () => ({
  useReviewShortcutsEnabled: () => settings.enabled,
}));
vi.setConfig({ testTimeout: 2000, hookTimeout: 2000 });
const frames = new Map<number, FrameRequestCallback>();
let frameId = 0;
let time = 0;
const decisions: Array<string> = [];
const immersive = vi.fn();

beforeEach(() => {
  settings.enabled = true;
  decisions.length = 0;
  frames.clear();
  frameId = 0;
  time = 0;
  immersive.mockClear();
  vi.spyOn(performance, "now").mockImplementation(() => time);
  vi.stubGlobal("requestAnimationFrame", (callback: FrameRequestCallback) => {
    frames.set(++frameId, callback);
    return frameId;
  });
  vi.stubGlobal("cancelAnimationFrame", (id: number) => frames.delete(id));
});
afterEach(() => {
  cleanup();
  vi.restoreAllMocks();
  vi.unstubAllGlobals();
});

function frame() {
  time += 16;
  act(() => {
    const callbacks = [...frames.values()];
    frames.clear();
    for (const callback of callbacks) callback(time);
  });
}

function Harness({ ended = false }: { ended?: boolean }) {
  const [index, setIndex] = useState(0);
  useReviewKeyboardShortcuts(
    (direction) => {
      if (index >= 5) return false;
      decisions.push(`${index}:${direction}`);
      setIndex(index + 1);
      return true;
    },
    () => {
      if (index === 0) return false;
      decisions.push(`${index}:undo`);
      setIndex(index - 1);
      return true;
    },
    immersive,
    String(index),
    !ended && index < 5,
  );
  return <div data-testid="card">{index}</div>;
}

test("dispatches idle separate presses immediately without throttling", () => {
  render(<Harness />);
  fireEvent.keyDown(window, { key: "ArrowLeft" });
  expect(decisions).toEqual(["0:left"]);
  expect(frames.size).toBe(0);
  fireEvent.keyDown(window, { key: "ArrowRight" });
  expect(decisions).toEqual(["0:left", "1:right"]);
  expect(frames.size).toBe(0);
});

test("presents each selected card before the next queued decision, preserving mixed action and Undo order", () => {
  render(<Harness />);
  act(() => {
    for (const key of ["ArrowLeft", "ArrowRight", "Backspace", "ArrowUp"]) {
      fireEvent.keyDown(window, { key });
    }
  });
  expect(decisions).toEqual(["0:left"]);
  expect(screen.getByTestId("card").textContent).toBe("1");
  frame();
  expect(decisions).toEqual(["0:left", "1:right"]);
  expect(screen.getByTestId("card").textContent).toBe("2");
  frame();
  expect(decisions.at(-1)).toBe("2:undo");
  expect(screen.getByTestId("card").textContent).toBe("1");
  frame();
  expect(decisions.at(-1)).toBe("1:up");
  expect(frames.size).toBe(0);
});

test("does not dispatch twice before a selection update commits", () => {
  render(<Harness />);
  act(() => {
    fireEvent.keyDown(window, { key: "ArrowLeft" });
    fireEvent.keyDown(window, { key: "ArrowRight" });
    expect(decisions).toEqual(["0:left"]);
    expect(frames.size).toBe(0);
  });
  frame();
  expect(decisions).toEqual(["0:left", "1:right"]);
});

test("keeps held repeats frame-scheduled after an immediate press", () => {
  render(<Harness />);
  fireEvent.keyDown(window, { key: "ArrowRight" });
  fireEvent.keyDown(window, { key: "ArrowRight", repeat: true });
  expect(decisions).toEqual(["0:right"]);
  expect(frames.size).toBe(0);
  time += 70;
  fireEvent.keyDown(window, { key: "ArrowRight", repeat: true });
  expect(decisions).toEqual(["0:right"]);
  expect(frames.size).toBe(1);
  frame();
  expect(decisions).toEqual(["0:right", "1:right"]);
  fireEvent.keyDown(window, { key: "ArrowRight", repeat: true });
  expect(frames.size).toBe(0);
});

test("throttles held repeats and drops pending repeats on release without dropping separate presses", () => {
  render(<Harness />);
  fireEvent.keyDown(window, { key: "ArrowLeft" });
  frame();
  for (let n = 0; n < 20; n++)
    fireEvent.keyDown(window, { key: "ArrowLeft", repeat: true });
  expect(frames.size).toBe(0);
  time += 70;
  fireEvent.keyDown(window, { key: "ArrowLeft", repeat: true });
  fireEvent.keyUp(window, { key: "ArrowLeft" });
  fireEvent.keyDown(window, { key: "ArrowRight" });
  frame();
  expect(decisions).toEqual(["0:left", "1:right"]);
  expect(frames.size).toBe(0);
});

test("no-op Undo does not block the following action", () => {
  render(<Harness />);
  fireEvent.keyDown(window, { key: "Backspace" });
  expect(decisions).toEqual([]);
  fireEvent.keyDown(window, { key: "ArrowRight" });
  expect(decisions).toEqual(["0:right"]);
  expect(frames.size).toBe(0);
});

test("queues Ctrl+Z as Undo in order and prevents the browser shortcut", () => {
  render(<Harness />);
  act(() => {
    fireEvent.keyDown(window, { key: "ArrowRight" });
    const allowed = fireEvent.keyDown(window, { key: "z", ctrlKey: true });
    fireEvent.keyDown(window, { key: "ArrowUp" });
    expect(allowed).toBe(false);
  });
  frame();
  frame();
  expect(decisions).toEqual(["0:right", "1:undo", "0:up"]);
});

test("leaves Ctrl+Z native in text fields and open overlays", () => {
  render(
    <>
      <Harness />
      <input aria-label="Tags" />
      <div contentEditable data-testid="editor" />
    </>,
  );
  expect(
    fireEvent.keyDown(screen.getByRole("textbox"), { key: "z", ctrlKey: true }),
  ).toBe(true);
  const editor = screen.getByTestId("editor");
  Object.defineProperty(editor, "isContentEditable", { value: true });
  expect(fireEvent.keyDown(editor, { key: "z", ctrlKey: true })).toBe(true);
  const overlay = document.createElement("div");
  overlay.setAttribute("data-slot", "popover-content");
  overlay.setAttribute("data-open", "");
  document.body.append(overlay);
  try {
    expect(fireEvent.keyDown(window, { key: "z", ctrlKey: true })).toBe(true);
  } finally {
    overlay.remove();
  }
  frame();
  expect(decisions).toEqual([]);
});

test.each([
  { ctrlKey: true, shiftKey: true },
  { ctrlKey: true, altKey: true },
  { ctrlKey: true, isComposing: true },
])("does not capture modified or composing Ctrl+Z (%o)", (modifiers) => {
  render(<Harness />);
  expect(fireEvent.keyDown(window, { key: "z", ...modifiers })).toBe(true);
  frame();
  expect(decisions).toEqual([]);
});

test("completion discards remaining decisions and Undo, leaving results concluded", () => {
  render(<Harness />);
  act(() => {
    for (let i = 0; i < 7; i++)
      fireEvent.keyDown(window, { key: "ArrowRight" });
    fireEvent.keyDown(window, { key: "Backspace" });
  });
  for (let i = 0; i < 8; i++) frame();
  expect(decisions).toEqual([
    "0:right",
    "1:right",
    "2:right",
    "3:right",
    "4:right",
  ]);
  expect(screen.getByTestId("card").textContent).toBe("5");
  for (const key of ["z", "Backspace", "ArrowRight", "t"]) {
    fireEvent.keyDown(window, { key });
  }
  const allowed = fireEvent.keyDown(window, { key: "z", ctrlKey: true });
  frame();
  expect(allowed).toBe(true);
  expect(screen.getByTestId("card").textContent).toBe("5");
  expect(immersive).not.toHaveBeenCalled();
  expect(frames.size).toBe(0);
});

test("ending review early cancels pending actions and ignores Undo without discarding history", () => {
  const { rerender } = render(<Harness />);
  act(() => {
    fireEvent.keyDown(window, { key: "ArrowRight" });
    fireEvent.keyDown(window, { key: "ArrowLeft" });
  });
  rerender(<Harness ended />);
  fireEvent.keyDown(window, { key: "z", ctrlKey: true });
  frame();
  expect(decisions).toEqual(["0:right"]);
  expect(screen.getByTestId("card").textContent).toBe("1");
  expect(frames.size).toBe(0);
});

test("holds the next decision until a delayed selection commit", () => {
  let commit: (() => void) | undefined;
  const handled = vi.fn();
  function DelayedHarness() {
    const [index, setIndex] = useState(0);
    useReviewKeyboardShortcuts(
      () => {
        handled(index);
        commit = () => setIndex(index + 1);
        return true;
      },
      () => false,
      immersive,
      String(index),
    );
    return <div>{index}</div>;
  }
  render(<DelayedHarness />);
  fireEvent.keyDown(window, { key: "ArrowLeft" });
  expect(handled.mock.calls).toEqual([[0]]);
  fireEvent.keyDown(window, { key: "ArrowRight" });
  frame();
  frame();
  frame();
  expect(handled.mock.calls).toEqual([[0]]);
  expect(frames.size).toBe(0);
  act(() => commit?.());
  frame();
  expect(handled.mock.calls).toEqual([[0], [1]]);
});

test.each(["blur", "disabled", "unmount", "hidden"])(
  "clears queued actions on %s",
  (reason) => {
    const rendered = render(<Harness />);
    act(() => {
      fireEvent.keyDown(window, { key: "ArrowRight" });
      fireEvent.keyDown(window, { key: "ArrowLeft" });
    });
    if (reason === "blur") fireEvent.blur(window);
    if (reason === "disabled") {
      settings.enabled = false;
      rendered.rerender(<Harness />);
    }
    if (reason === "unmount") rendered.unmount();
    if (reason === "hidden") {
      vi.spyOn(document, "visibilityState", "get").mockReturnValue("hidden");
      fireEvent(document, new Event("visibilitychange"));
    }
    frame();
    expect(decisions).toEqual(["0:right"]);
    expect(frames.size).toBe(0);
  },
);

test("keeps theater toggle immediate and ignores repeated toggle events", () => {
  render(<Harness />);
  fireEvent.keyDown(window, { key: "t" });
  fireEvent.keyDown(window, { key: "t", repeat: true });
  expect(immersive).toHaveBeenCalledTimes(1);
  expect(frames.size).toBe(0);
});

test.each([
  "context-menu-content",
  "context-menu-sub-content",
  "sheet-content",
])("does not make or undo review decisions while %s is open", (slot) => {
  render(<Harness />);
  const overlay = document.createElement("div");
  overlay.setAttribute("data-slot", slot);
  overlay.setAttribute("data-open", "");
  document.body.append(overlay);
  try {
    fireEvent.keyDown(window, { key: "ArrowRight" });
    fireEvent.keyDown(window, { key: "h" });
    fireEvent.keyDown(window, { key: "z", ctrlKey: true });
    frame();
    expect(decisions).toEqual([]);
  } finally {
    overlay.remove();
  }
});

test("ignores modified keys, text inputs, and open overlays", () => {
  render(
    <>
      <Harness />
      <input aria-label="Tags" />
    </>,
  );
  fireEvent.keyDown(window, { key: "ArrowLeft", ctrlKey: true });
  fireEvent.keyDown(screen.getByRole("textbox"), { key: "h" });
  const overlay = document.createElement("div");
  overlay.setAttribute("data-slot", "popover-content");
  overlay.setAttribute("data-open", "");
  document.body.append(overlay);
  fireEvent.keyDown(window, { key: "ArrowRight" });
  overlay.remove();
  frame();
  expect(decisions).toEqual([]);
});

test("keeps Left Arrow in the actual context menu instead of making a review decision", async () => {
  render(
    <>
      <Harness />
      <ContextMenu>
        <ContextMenuButtonTrigger>Quick actions</ContextMenuButtonTrigger>
        <ContextMenuContent>
          <ContextMenuItem>Menu action</ContextMenuItem>
        </ContextMenuContent>
      </ContextMenu>
    </>,
  );
  fireEvent.click(screen.getByRole("button", { name: "Quick actions" }));
  const menuItem = await screen.findByRole("menuitem", { name: "Menu action" });
  act(() => menuItem.focus());
  fireEvent.keyDown(menuItem, { key: "ArrowLeft" });
  frame();
  expect(decisions).toEqual([]);
  expect(screen.getByRole("menu")).toBeTruthy();
  expect(document.activeElement).toBe(menuItem);
});

test("Left Arrow still returns from a submenu without triggering a review action", async () => {
  render(
    <>
      <Harness />
      <ContextMenu>
        <ContextMenuButtonTrigger>Quick actions</ContextMenuButtonTrigger>
        <ContextMenuContent>
          <ContextMenuSub>
            <ContextMenuSubTrigger>More actions</ContextMenuSubTrigger>
            <ContextMenuSubContent>
              <ContextMenuItem>Nested action</ContextMenuItem>
            </ContextMenuSubContent>
          </ContextMenuSub>
        </ContextMenuContent>
      </ContextMenu>
    </>,
  );
  fireEvent.click(screen.getByRole("button", { name: "Quick actions" }));
  const submenuTrigger = await screen.findByRole("menuitem", {
    name: "More actions",
  });
  act(() => submenuTrigger.focus());
  fireEvent.keyDown(submenuTrigger, { key: "ArrowRight" });
  const menuItem = await screen.findByRole("menuitem", {
    name: "Nested action",
  });
  act(() => menuItem.focus());
  fireEvent.keyDown(menuItem, { key: "ArrowLeft" });
  frame();
  expect(decisions).toEqual([]);
  expect(screen.queryByRole("menuitem", { name: "Nested action" })).toBeNull();
  expect(screen.getByRole("menu")).toBeTruthy();
  expect(document.activeElement).toBe(submenuTrigger);
});

test("does not execute a queued decision after a text input gains focus", () => {
  render(
    <>
      <Harness />
      <input aria-label="Tags" />
    </>,
  );
  act(() => {
    fireEvent.keyDown(window, { key: "ArrowRight" });
    fireEvent.keyDown(window, { key: "ArrowLeft" });
  });
  screen.getByRole("textbox").focus();
  frame();
  expect(decisions).toEqual(["0:right"]);
  expect(frames.size).toBe(0);
});
