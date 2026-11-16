// Copyright 2026 hyAway contributors
// SPDX-License-Identifier: Apache-2.0
// @vitest-environment jsdom

import {
  act,
  cleanup,
  fireEvent,
  render,
  renderHook,
} from "@testing-library/react";
import { useCallback } from "react";
import { createPortal } from "react-dom";
import { afterEach, describe, expect, it, vi } from "vitest";
import {
  getMasonryNavigationTargetIndex,
  useMasonryNavigation,
} from "./use-masonry-navigation";
import type { MasonryVirtualItem } from "./use-masonry-navigation";
import type { ReactNode } from "react";

const virtualItems: Array<MasonryVirtualItem> = [
  { index: 0, lane: 0, start: 0, size: 80 },
  { index: 1, lane: 1, start: 0, size: 80 },
  { index: 2, lane: 2, start: 0, size: 80 },
  { index: 3, lane: 0, start: 100, size: 80 },
  { index: 4, lane: 1, start: 130, size: 80 },
  { index: 5, lane: 2, start: 90, size: 80 },
  { index: 6, lane: 0, start: 200, size: 80 },
  { index: 7, lane: 1, start: 210, size: 80 },
];

describe("getMasonryNavigationTargetIndex", () => {
  it.each([
    ["focusRight", virtualItems[3], 4],
    ["focusLeft", virtualItems[3], 5],
    ["focusRight", virtualItems[5], 3],
  ] as const)("wraps lanes for %s", (command, currentItem, expected) => {
    expect(
      getMasonryNavigationTargetIndex({
        command,
        currentItem,
        virtualItems,
        lanes: 3,
        totalItems: virtualItems.length,
      }),
    ).toBe(expected);
  });

  it("chooses the closest vertical position when crossing lanes", () => {
    expect(
      getMasonryNavigationTargetIndex({
        command: "focusRight",
        currentItem: virtualItems[6],
        virtualItems,
        lanes: 3,
        totalItems: virtualItems.length,
      }),
    ).toBe(7);
  });

  it("selects the item intersecting the horizontal anchor", () => {
    const sizedItems: Array<MasonryVirtualItem> = [
      { index: 0, lane: 0, start: 100, size: 200 },
      { index: 1, lane: 1, start: 100, size: 40 },
      { index: 2, lane: 1, start: 180, size: 40 },
    ];

    expect(
      getMasonryNavigationTargetIndex({
        command: "focusRight",
        currentItem: sizedItems[0],
        virtualItems: sizedItems,
        lanes: 2,
        totalItems: sizedItems.length,
        horizontalAnchorPosition: 120,
      }),
    ).toBe(1);
  });

  it("selects the closest center when no item meaningfully intersects the anchor", () => {
    const sizedItems: Array<MasonryVirtualItem> = [
      { index: 0, lane: 0, start: 100, size: 100 },
      { index: 1, lane: 1, start: 0, size: 100 },
      { index: 2, lane: 1, start: 190, size: 20 },
    ];

    expect(
      getMasonryNavigationTargetIndex({
        command: "focusRight",
        currentItem: sizedItems[0],
        virtualItems: sizedItems,
        lanes: 2,
        totalItems: sizedItems.length,
        horizontalAnchorPosition: 140,
      }),
    ).toBe(2);
  });

  it("does not prioritize an intersection near the item's edge", () => {
    const sizedItems: Array<MasonryVirtualItem> = [
      { index: 0, lane: 0, start: 150, size: 100 },
      { index: 1, lane: 1, start: 199, size: 100 },
      { index: 2, lane: 1, start: 160, size: 30 },
    ];

    expect(
      getMasonryNavigationTargetIndex({
        command: "focusRight",
        currentItem: sizedItems[0],
        virtualItems: sizedItems,
        lanes: 2,
        totalItems: sizedItems.length,
        horizontalAnchorPosition: 200,
      }),
    ).toBe(2);
  });

  it("prioritizes a meaningful intersection over a closer center", () => {
    const sizedItems: Array<MasonryVirtualItem> = [
      { index: 0, lane: 0, start: 150, size: 100 },
      { index: 1, lane: 1, start: 180, size: 80 },
      { index: 2, lane: 1, start: 197, size: 20 },
    ];

    expect(
      getMasonryNavigationTargetIndex({
        command: "focusRight",
        currentItem: sizedItems[0],
        virtualItems: sizedItems,
        lanes: 2,
        totalItems: sizedItems.length,
        horizontalAnchorPosition: 200,
      }),
    ).toBe(1);
  });

  it("uses center distance when multiple items touch the anchor", () => {
    const sizedItems: Array<MasonryVirtualItem> = [
      { index: 0, lane: 0, start: 50, size: 100 },
      { index: 1, lane: 1, start: 0, size: 100 },
      { index: 2, lane: 1, start: 100, size: 30 },
    ];

    expect(
      getMasonryNavigationTargetIndex({
        command: "focusRight",
        currentItem: sizedItems[0],
        virtualItems: sizedItems,
        lanes: 2,
        totalItems: sizedItems.length,
        horizontalAnchorPosition: 100,
      }),
    ).toBe(2);
  });

  it.each([
    ["focusUp", virtualItems[6], 3],
    ["focusDown", virtualItems[3], 6],
  ] as const)(
    "stays in the current lane for %s",
    (command, currentItem, expected) => {
      expect(
        getMasonryNavigationTargetIndex({
          command,
          currentItem,
          virtualItems,
          lanes: 3,
          totalItems: virtualItems.length,
        }),
      ).toBe(expected);
    },
  );

  it.each([
    ["focusFirst", 0],
    ["focusLast", virtualItems.length - 1],
  ] as const)("resolves %s", (command, expected) => {
    expect(
      getMasonryNavigationTargetIndex({
        command,
        currentItem: virtualItems[4],
        virtualItems,
        lanes: 3,
        totalItems: virtualItems.length,
      }),
    ).toBe(expected);
  });
});

const linearVirtualItems: Array<MasonryVirtualItem> = [
  { index: 0, lane: 0, start: 0, size: 80 },
  { index: 1, lane: 1, start: 0, size: 80 },
  { index: 2, lane: 0, start: 100, size: 80 },
];

function keyboardEvent(
  key: string,
  options: { repeat?: boolean } = {},
): React.KeyboardEvent {
  return {
    key,
    repeat: options.repeat ?? false,
    preventDefault: vi.fn(),
    nativeEvent: new KeyboardEvent("keydown", { key }),
  } as unknown as React.KeyboardEvent;
}

function mockItemRect(element: HTMLElement, top: number, height = 80) {
  vi.spyOn(element, "getBoundingClientRect").mockReturnValue({
    top,
    bottom: top + height,
    left: 0,
    right: 80,
    x: 0,
    y: top,
    width: 80,
    height,
    toJSON: () => ({}),
  });
}

function NavigationTestItem({
  itemIndex,
  tabIndex,
  setLinkRef,
  handleItemFocus,
}: {
  itemIndex: number;
  tabIndex: number;
  setLinkRef: (element: HTMLElement | null, itemIndex: number) => void;
  handleItemFocus: (itemIndex: number) => void;
}) {
  const setRef = useCallback(
    (element: HTMLAnchorElement | null) => {
      if (element) {
        element.scrollIntoView = vi.fn();
      }
      setLinkRef(element, itemIndex);
    },
    [itemIndex, setLinkRef],
  );

  return (
    <a
      ref={setRef}
      href={`#${itemIndex}`}
      data-testid={`item-${itemIndex}`}
      tabIndex={tabIndex}
      onFocus={() => handleItemFocus(itemIndex)}
    />
  );
}

function NavigationTestGrid({
  items,
  scrollToIndex,
  children,
}: {
  items: Array<MasonryVirtualItem>;
  scrollToIndex: NonNullable<
    Parameters<typeof useMasonryNavigation>[0]["scrollToIndex"]
  >;
  children?: ReactNode;
}) {
  const navigation = useMasonryNavigation({
    lanes: 2,
    totalItems: 20,
    virtualItems: items,
    scrollToIndex,
  });

  return (
    <ul
      ref={navigation.setGridRef}
      role="grid"
      tabIndex={-1}
      data-testid="grid"
      data-focused-index={navigation.focusedIndex}
      onKeyDown={navigation.handleKeyDown}
    >
      {items.map((item) => (
        <li key={item.index}>
          <NavigationTestItem
            itemIndex={item.index}
            tabIndex={navigation.getTabIndex(item.index)}
            setLinkRef={navigation.setLinkRef}
            handleItemFocus={navigation.handleItemFocus}
          />
        </li>
      ))}
      {children}
    </ul>
  );
}

describe("useMasonryNavigation", () => {
  afterEach(() => {
    cleanup();
    document
      .querySelectorAll("[data-navigation-test-outside]")
      .forEach((element) => element.remove());
  });

  it.each(["ArrowLeft", "ArrowRight"])(
    "leaves %s in a portalled menu instead of navigating thumbnails",
    (key) => {
      const scrollToIndex = vi.fn();
      const view = render(
        <NavigationTestGrid
          items={linearVirtualItems}
          scrollToIndex={scrollToIndex}
        >
          {createPortal(
            <div role="menu">
              <button role="menuitem" data-testid="menu-item">
                Menu action
              </button>
            </div>,
            document.body,
          )}
        </NavigationTestGrid>,
      );
      const source = view.getByTestId("item-0");
      const menuItem = view.getByTestId("menu-item");
      act(() => {
        source.focus();
        menuItem.focus();
      });
      const event = new KeyboardEvent("keydown", {
        key,
        bubbles: true,
        cancelable: true,
      });
      act(() => menuItem.dispatchEvent(event));

      expect(document.activeElement).toBe(menuItem);
      expect(view.getByTestId("grid").getAttribute("data-focused-index")).toBe(
        "0",
      );
      expect(event.defaultPrevented).toBe(false);
      expect(scrollToIndex).not.toHaveBeenCalled();

      source.focus();
      fireEvent.keyDown(source, { key });
      expect(document.activeElement).toBe(view.getByTestId("item-1"));
    },
  );

  const horizontalSessionItems: Array<MasonryVirtualItem> = [
    { index: 0, lane: 0, start: 100, size: 40 },
    { index: 1, lane: 1, start: 100, size: 200 },
    { index: 2, lane: 2, start: 100, size: 40 },
    { index: 3, lane: 2, start: 180, size: 40 },
    { index: 4, lane: 1, start: 320, size: 40 },
    { index: 5, lane: 0, start: 180, size: 40 },
    { index: 6, lane: 0, start: 320, size: 40 },
    { index: 7, lane: 2, start: 320, size: 40 },
  ];

  it("retains the horizontal anchor across separate horizontal commands", () => {
    const { result } = renderHook(() =>
      useMasonryNavigation({
        lanes: 3,
        totalItems: horizontalSessionItems.length,
        virtualItems: horizontalSessionItems,
      }),
    );

    act(() => result.current.handleItemFocus(0));
    act(() => result.current.handleKeyDown(keyboardEvent("ArrowRight")));
    act(() => result.current.handleKeyDown(keyboardEvent("ArrowRight")));

    expect(result.current.focusedIndex).toBe(2);
  });

  it("retains the horizontal anchor through internal focus events", () => {
    const { result } = renderHook(() =>
      useMasonryNavigation({
        lanes: 3,
        totalItems: horizontalSessionItems.length,
        virtualItems: horizontalSessionItems,
      }),
    );
    const firstTarget = document.createElement("a");
    firstTarget.scrollIntoView = vi.fn();
    vi.spyOn(firstTarget, "focus").mockImplementation(() => {
      result.current.handleItemFocus(1);
    });

    act(() => result.current.setLinkRef(firstTarget, 1));
    act(() => result.current.handleItemFocus(0));
    act(() => result.current.handleKeyDown(keyboardEvent("ArrowRight")));
    act(() => result.current.handleKeyDown(keyboardEvent("ArrowRight")));

    expect(result.current.focusedIndex).toBe(2);
  });

  it("retains the horizontal anchor when direction changes", () => {
    const { result } = renderHook(() =>
      useMasonryNavigation({
        lanes: 3,
        totalItems: horizontalSessionItems.length,
        virtualItems: horizontalSessionItems,
      }),
    );

    act(() => result.current.handleItemFocus(0));
    act(() => result.current.handleKeyDown(keyboardEvent("ArrowRight")));
    act(() => result.current.handleKeyDown(keyboardEvent("ArrowLeft")));

    expect(result.current.focusedIndex).toBe(0);
  });

  it("resets the horizontal anchor after vertical navigation", () => {
    const { result } = renderHook(() =>
      useMasonryNavigation({
        lanes: 3,
        totalItems: horizontalSessionItems.length,
        virtualItems: horizontalSessionItems,
      }),
    );

    act(() => result.current.handleItemFocus(0));
    act(() => result.current.handleKeyDown(keyboardEvent("ArrowRight")));
    act(() => result.current.handleKeyDown(keyboardEvent("ArrowDown")));
    act(() => result.current.handleKeyDown(keyboardEvent("ArrowRight")));

    expect(result.current.focusedIndex).toBe(7);
  });

  it("resets the horizontal anchor after external focus movement", () => {
    const { result } = renderHook(() =>
      useMasonryNavigation({
        lanes: 3,
        totalItems: horizontalSessionItems.length,
        virtualItems: horizontalSessionItems,
      }),
    );

    act(() => result.current.handleItemFocus(0));
    act(() => result.current.handleKeyDown(keyboardEvent("ArrowRight")));
    act(() => result.current.handleItemFocus(4));
    act(() => result.current.handleKeyDown(keyboardEvent("ArrowRight")));

    expect(result.current.focusedIndex).toBe(7);
  });

  it("resets the horizontal anchor when the current item geometry changes", () => {
    const { result, rerender } = renderHook(
      ({ items }) =>
        useMasonryNavigation({
          lanes: 3,
          totalItems: items.length,
          virtualItems: items,
        }),
      { initialProps: { items: horizontalSessionItems } },
    );

    act(() => result.current.handleItemFocus(0));
    act(() => result.current.handleKeyDown(keyboardEvent("ArrowRight")));

    const resizedItems = horizontalSessionItems.map((item) =>
      item.index === 1 ? { ...item, start: 180, size: 120 } : item,
    );
    rerender({ items: resizedItems });
    act(() => result.current.handleKeyDown(keyboardEvent("ArrowRight")));

    expect(result.current.focusedIndex).toBe(3);
  });

  it("retains the focused projected position when items are removed", () => {
    const { result, rerender } = renderHook(
      ({ totalItems }) =>
        useMasonryNavigation({
          lanes: 2,
          totalItems,
          virtualItems: linearVirtualItems,
        }),
      { initialProps: { totalItems: 3 } },
    );

    act(() => result.current.handleItemFocus(1));
    rerender({ totalItems: 2 });

    expect(result.current.focusedIndex).toBe(1);
  });

  it("scrolls to and focuses an unmounted fallback after removal", () => {
    const scrollToIndex = vi.fn();
    const { result, rerender } = renderHook(
      ({ totalItems }) =>
        useMasonryNavigation({
          lanes: 2,
          totalItems,
          virtualItems: [linearVirtualItems[0]],
          scrollToIndex,
        }),
      { initialProps: { totalItems: 3 } },
    );
    const grid = document.createElement("ul");
    const source = document.createElement("a");
    const fallback = document.createElement("a");
    source.href = "#source";
    const focus = vi.spyOn(fallback, "focus");
    grid.append(source);
    document.body.append(grid);

    act(() => {
      result.current.setGridRef(grid);
      result.current.setLinkRef(source, 2);
      source.focus();
      result.current.handleItemFocus(2);
    });
    rerender({ totalItems: 2 });

    expect(scrollToIndex).toHaveBeenCalledWith(1, {
      align: "auto",
      behavior: "auto",
    });

    grid.append(fallback);
    act(() => result.current.setLinkRef(fallback, 1));
    expect(focus).toHaveBeenCalledWith({ preventScroll: true });
  });

  it("clears focus when the collection becomes empty", () => {
    const { result, rerender } = renderHook(
      ({ totalItems }) =>
        useMasonryNavigation({
          lanes: 1,
          totalItems,
          virtualItems: linearVirtualItems,
        }),
      { initialProps: { totalItems: 1 } },
    );

    act(() => result.current.handleItemFocus(0));
    rerender({ totalItems: 0 });

    expect(result.current.focusedIndex).toBeNull();
  });

  it("focuses a pending index after its element mounts", () => {
    const scrollToIndex = vi.fn();
    const { result } = renderHook(() =>
      useMasonryNavigation({
        lanes: 2,
        totalItems: 3,
        virtualItems: [linearVirtualItems[0]],
        scrollToIndex,
      }),
    );
    const grid = document.createElement("ul");
    const source = document.createElement("a");
    const target = document.createElement("a");
    source.href = "#source";
    const focus = vi.spyOn(target, "focus");
    grid.append(source);
    document.body.append(grid);

    act(() => {
      result.current.setGridRef(grid);
      result.current.setLinkRef(source, 0);
      source.focus();
      result.current.handleItemFocus(0);
    });
    act(() => result.current.handleKeyDown(keyboardEvent("End")));

    expect(scrollToIndex).toHaveBeenCalledWith(2, {
      align: "auto",
      behavior: "smooth",
    });

    grid.append(target);
    act(() => result.current.setLinkRef(target, 2));
    expect(focus).toHaveBeenCalledWith({ preventScroll: true });
  });

  it("keeps gallery focus while mounting a distant navigation target", () => {
    const scrollToIndex = vi.fn();
    const startWindow: Array<MasonryVirtualItem> = [
      { index: 0, lane: 0, start: 0, size: 80 },
      { index: 1, lane: 1, start: 0, size: 80 },
    ];
    const endWindow: Array<MasonryVirtualItem> = [
      { index: 18, lane: 1, start: 1_000, size: 80 },
      { index: 19, lane: 0, start: 1_000, size: 80 },
    ];
    const view = render(
      <NavigationTestGrid items={startWindow} scrollToIndex={scrollToIndex} />,
    );
    const grid = view.getByTestId("grid");

    view.getByTestId("item-0").focus();
    fireEvent.keyDown(view.getByTestId("item-0"), { key: "End" });

    expect(document.activeElement).toBe(grid);
    expect(scrollToIndex).toHaveBeenCalledWith(19, {
      align: "auto",
      behavior: "smooth",
    });

    view.rerender(
      <NavigationTestGrid items={endWindow} scrollToIndex={scrollToIndex} />,
    );

    const destination = view.getByTestId("item-19");
    expect(document.activeElement).toBe(destination);
    expect(destination.hasAttribute("data-keyboard-focus-visible")).toBe(true);
  });

  it.each([
    ["PageDown", 0, 2, -100, 20],
    ["PageUp", 2, 0, 20, 200],
  ] as const)(
    "keeps native %s scrolling and focuses the topmost visible item in the lane",
    (key, currentIndex, expectedIndex, firstTop, lastTop) => {
      vi.useFakeTimers();
      try {
        const view = render(
          <NavigationTestGrid
            items={linearVirtualItems}
            scrollToIndex={vi.fn()}
          />,
        );
        const first = view.getByTestId("item-0");
        const last = view.getByTestId("item-2");
        mockItemRect(first, firstTop);
        mockItemRect(last, lastTop);
        const current = view.getByTestId(`item-${currentIndex}`);
        const event = new KeyboardEvent("keydown", {
          key,
          bubbles: true,
          cancelable: true,
        });

        current.focus();
        act(() => current.dispatchEvent(event));

        expect(event.defaultPrevented).toBe(false);

        act(() => vi.advanceTimersByTime(50));
        expect(document.activeElement).toBe(current);

        act(() => {
          window.dispatchEvent(new Event("scroll"));
          document.dispatchEvent(new Event("scrollend"));
        });

        const destination = view.getByTestId(`item-${expectedIndex}`);
        expect(document.activeElement).toBe(destination);
        expect(destination.hasAttribute("data-keyboard-focus-visible")).toBe(
          true,
        );
      } finally {
        vi.clearAllTimers();
        vi.useRealTimers();
      }
    },
  );

  it("skips a page-navigation target whose focus ring is behind the top inset", () => {
    vi.useFakeTimers();
    try {
      const pageItems: Array<MasonryVirtualItem> = [
        { index: 0, lane: 0, start: 0, size: 80 },
        { index: 1, lane: 1, start: 0, size: 80 },
        { index: 2, lane: 0, start: 100, size: 80 },
        { index: 4, lane: 0, start: 200, size: 80 },
      ];
      const view = render(
        <NavigationTestGrid items={pageItems} scrollToIndex={vi.fn()} />,
      );
      const source = view.getByTestId("item-0");
      const covered = view.getByTestId("item-2");
      const clear = view.getByTestId("item-4");
      source.style.scrollMarginTop = "64px";
      covered.style.scrollMarginTop = "64px";
      clear.style.scrollMarginTop = "64px";
      mockItemRect(source, -100);
      mockItemRect(covered, 20);
      mockItemRect(clear, 120);

      source.focus();
      fireEvent.keyDown(source, { key: "PageDown" });
      act(() => {
        window.dispatchEvent(new Event("scroll"));
        document.dispatchEvent(new Event("scrollend"));
      });

      expect(document.activeElement).toBe(clear);
      expect(clear.hasAttribute("data-keyboard-focus-visible")).toBe(true);
    } finally {
      vi.clearAllTimers();
      vi.useRealTimers();
    }
  });

  it("makes the first rendered item tabbable when focus is virtualized away", () => {
    const { result } = renderHook(() =>
      useMasonryNavigation({
        lanes: 2,
        totalItems: 3,
        virtualItems: linearVirtualItems.slice(1),
      }),
    );

    act(() => result.current.handleItemFocus(0));

    expect(result.current.getTabIndex(1)).toBe(0);
    expect(result.current.getTabIndex(2)).toBe(-1);
  });

  it("uses immediate scrolling for repeated navigation", () => {
    const { result } = renderHook(() =>
      useMasonryNavigation({
        lanes: 2,
        totalItems: 3,
        virtualItems: linearVirtualItems,
      }),
    );
    const target = document.createElement("a");
    const scrollIntoView = vi.fn();
    target.scrollIntoView = scrollIntoView;

    act(() => result.current.handleItemFocus(0));
    act(() => result.current.setLinkRef(target, 1));
    act(() =>
      result.current.handleKeyDown(
        keyboardEvent("ArrowRight", { repeat: true }),
      ),
    );

    expect(scrollIntoView).toHaveBeenCalledWith({
      behavior: "instant",
      block: "nearest",
    });
  });

  it("navigates a large collection using only the virtual window", () => {
    const { result } = renderHook(() =>
      useMasonryNavigation({
        lanes: 2,
        totalItems: 10_000,
        virtualItems: linearVirtualItems,
      }),
    );

    act(() => result.current.handleItemFocus(0));
    act(() => result.current.handleKeyDown(keyboardEvent("ArrowRight")));

    expect(result.current.focusedIndex).toBe(1);
  });

  it("restores an evicted focused item and replays one arrow command", () => {
    const scrollToIndex = vi.fn();
    const focusedWindow: Array<MasonryVirtualItem> = [
      { index: 0, lane: 0, start: 0, size: 80 },
      { index: 1, lane: 1, start: 0, size: 80 },
    ];
    const scrolledWindow: Array<MasonryVirtualItem> = [
      { index: 10, lane: 0, start: 1_000, size: 80 },
      { index: 11, lane: 1, start: 1_000, size: 80 },
    ];
    const view = render(
      <NavigationTestGrid
        items={focusedWindow}
        scrollToIndex={scrollToIndex}
      />,
    );

    view.getByTestId("item-0").focus();
    view.rerender(
      <NavigationTestGrid
        items={scrolledWindow}
        scrollToIndex={scrollToIndex}
      />,
    );

    const grid = view.getByTestId("grid");
    expect(document.activeElement).toBe(grid);

    fireEvent.keyDown(grid, { key: "ArrowRight" });
    fireEvent.keyDown(grid, { key: "ArrowRight", repeat: true });

    expect(scrollToIndex).toHaveBeenCalledOnce();
    expect(scrollToIndex).toHaveBeenCalledWith(0, {
      align: "auto",
      behavior: "auto",
    });

    view.rerender(
      <NavigationTestGrid
        items={focusedWindow}
        scrollToIndex={scrollToIndex}
      />,
    );

    const destination = view.getByTestId("item-1");
    expect(document.activeElement).toBe(destination);
    expect(destination.scrollIntoView).toHaveBeenCalledWith({
      behavior: "instant",
      block: "nearest",
    });
    expect(grid.getAttribute("data-focused-index")).toBe("1");

    view.rerender(
      <NavigationTestGrid
        items={scrolledWindow}
        scrollToIndex={scrollToIndex}
      />,
    );
    expect(document.activeElement).toBe(grid);

    view.rerender(
      <NavigationTestGrid
        items={focusedWindow}
        scrollToIndex={scrollToIndex}
      />,
    );
    expect(document.activeElement).toBe(view.getByTestId("item-1"));
    expect(
      view.getByTestId("item-1").hasAttribute("data-keyboard-focus-visible"),
    ).toBe(true);
  });

  it("replays recovery when the restored link mounts after its geometry", () => {
    const scrollToIndex = vi.fn();
    const focusedWindow: Array<MasonryVirtualItem> = [
      { index: 0, lane: 0, start: 0, size: 80 },
      { index: 1, lane: 1, start: 0, size: 80 },
    ];
    const scrolledWindow: Array<MasonryVirtualItem> = [
      { index: 10, lane: 0, start: 1_000, size: 80 },
      { index: 11, lane: 1, start: 1_000, size: 80 },
    ];
    const { result, rerender } = renderHook(
      ({ items }) =>
        useMasonryNavigation({
          lanes: 2,
          totalItems: 20,
          virtualItems: items,
          scrollToIndex,
        }),
      { initialProps: { items: focusedWindow } },
    );
    const grid = document.createElement("ul");
    grid.tabIndex = -1;
    const source = document.createElement("a");
    const destination = document.createElement("a");
    source.href = "#source";
    destination.href = "#destination";
    source.scrollIntoView = vi.fn();
    destination.scrollIntoView = vi.fn();
    const destinationFocus = vi.spyOn(destination, "focus");
    grid.append(source);
    document.body.append(grid);

    act(() => {
      result.current.setGridRef(grid);
      result.current.setLinkRef(source, 0);
      source.focus();
      result.current.handleItemFocus(0);
    });

    rerender({ items: scrolledWindow });
    act(() => result.current.setLinkRef(null, 0));
    source.remove();
    expect(document.activeElement).toBe(grid);
    act(() => result.current.handleKeyDown(keyboardEvent("ArrowRight")));

    expect(scrollToIndex).toHaveBeenCalledWith(0, {
      align: "auto",
      behavior: "auto",
    });

    rerender({ items: focusedWindow });
    expect(result.current.focusedIndex).toBe(1);
    expect(scrollToIndex).toHaveBeenLastCalledWith(1, {
      align: "auto",
      behavior: "auto",
    });

    grid.append(source, destination);
    act(() => {
      result.current.setLinkRef(source, 0);
      result.current.setLinkRef(destination, 1);
    });

    expect(result.current.focusedIndex).toBe(1);
    expect(document.activeElement).toBe(destination);
    expect(destination.hasAttribute("data-keyboard-focus-visible")).toBe(true);
    expect(destinationFocus).toHaveBeenCalledWith({ preventScroll: true });
  });

  it("cancels pending recovery when focus leaves the gallery", () => {
    const scrollToIndex = vi.fn();
    const focusedWindow: Array<MasonryVirtualItem> = [
      { index: 0, lane: 0, start: 0, size: 80 },
      { index: 1, lane: 1, start: 0, size: 80 },
    ];
    const scrolledWindow: Array<MasonryVirtualItem> = [
      { index: 10, lane: 0, start: 1_000, size: 80 },
      { index: 11, lane: 1, start: 1_000, size: 80 },
    ];
    const view = render(
      <NavigationTestGrid
        items={focusedWindow}
        scrollToIndex={scrollToIndex}
      />,
    );
    const outsideButton = document.createElement("button");
    outsideButton.dataset.navigationTestOutside = "";
    document.body.append(outsideButton);

    view.getByTestId("item-0").focus();
    view.rerender(
      <NavigationTestGrid
        items={scrolledWindow}
        scrollToIndex={scrollToIndex}
      />,
    );
    fireEvent.keyDown(view.getByTestId("grid"), { key: "ArrowRight" });
    outsideButton.focus();

    view.rerender(
      <NavigationTestGrid
        items={focusedWindow}
        scrollToIndex={scrollToIndex}
      />,
    );

    expect(document.activeElement).toBe(outsideButton);
    expect(view.getByTestId("grid").getAttribute("data-focused-index")).toBe(
      "0",
    );
  });

  it("does not restore an evicted item after focus leaves the gallery", () => {
    const scrollToIndex = vi.fn();
    const focusedWindow: Array<MasonryVirtualItem> = [
      { index: 0, lane: 0, start: 0, size: 80 },
      { index: 1, lane: 1, start: 0, size: 80 },
    ];
    const scrolledWindow: Array<MasonryVirtualItem> = [
      { index: 10, lane: 0, start: 1_000, size: 80 },
      { index: 11, lane: 1, start: 1_000, size: 80 },
    ];
    const view = render(
      <NavigationTestGrid
        items={focusedWindow}
        scrollToIndex={scrollToIndex}
      />,
    );
    const outsideButton = document.createElement("button");
    outsideButton.dataset.navigationTestOutside = "";
    document.body.append(outsideButton);

    view.getByTestId("item-0").focus();
    view.rerender(
      <NavigationTestGrid
        items={scrolledWindow}
        scrollToIndex={scrollToIndex}
      />,
    );
    outsideButton.focus();

    view.rerender(
      <NavigationTestGrid
        items={focusedWindow}
        scrollToIndex={scrollToIndex}
      />,
    );

    expect(document.activeElement).toBe(outsideButton);
  });
});
