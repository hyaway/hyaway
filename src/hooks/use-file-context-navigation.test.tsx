// Copyright 2026 hyAway contributors
// SPDX-License-Identifier: Apache-2.0
// @vitest-environment jsdom

import { cleanup, fireEvent, renderHook } from "@testing-library/react";
import { afterEach, expect, test, vi } from "vitest";
import { useFileContextNavigation } from "./use-file-context-navigation";

const { navigate } = vi.hoisted(() => ({
  navigate: vi.fn().mockResolvedValue(undefined),
}));
vi.mock("@tanstack/react-router", () => ({ useNavigate: () => navigate }));
vi.mock("@/hooks/use-url-with-api-key", () => ({
  usePrefetchFileImage: vi.fn(),
}));
vi.mock("@/integrations/hydrus-api/queries/manage-files", () => ({
  useGetSingleFileMetadata: () => ({ data: undefined }),
}));

afterEach(() => {
  cleanup();
  vi.clearAllMocks();
});

function setup(fileId = 2) {
  return renderHook(() =>
    useFileContextNavigation({
      fileId,
      fileIds: [1, 2, 3],
      isLoading: false,
      isError: false,
      contextRoute: "/history/$fileId",
      buildParams: (id) => ({ fileId: String(id) }),
    }),
  );
}

test("exposes adjacent targets and navigates in the same context", async () => {
  const { result } = setup();
  expect(result.current.imageNavigation.previous?.fileId).toBe(1);
  expect(result.current.imageNavigation.next?.fileId).toBe(3);
  await result.current.imageNavigation.navigate(3);
  expect(navigate).toHaveBeenCalledWith({
    to: "/history/$fileId",
    params: { fileId: "3" },
    replace: true,
  });
});

test("exposes a null target at the beginning and end", () => {
  const first = setup(1);
  expect(first.result.current.imageNavigation.previous).toBeNull();
  first.unmount();
  const last = setup(3);
  expect(last.result.current.imageNavigation.next).toBeNull();
});

test("keeps keyboard and button navigation unchanged", () => {
  const { result } = setup();
  fireEvent.keyDown(window, { key: "[" });
  result.current.navActions[1].onClick();
  expect(navigate.mock.calls.map(([options]) => options.params.fileId)).toEqual(
    ["1", "3"],
  );
});

test("does not let the old global swipe handler navigate image-managed surfaces", () => {
  setup();
  const image = document.createElement("div");
  image.setAttribute("data-image-swipe", "");
  document.body.append(image);
  fireEvent.touchStart(image, {
    touches: [{ clientX: 250, clientY: 100, identifier: 1 }],
  });
  fireEvent.touchMove(image, {
    touches: [{ clientX: 100, clientY: 100, identifier: 1 }],
  });
  fireEvent.touchEnd(image);
  image.remove();
  expect(navigate).not.toHaveBeenCalled();
});

test.each(["vds-controls", "vds-slider", "file-metadata"])(
  "does not immediately navigate swipes outside cards on %s",
  (className) => {
    setup();
    const element = document.createElement("div");
    element.className = className;
    document.body.append(element);
    fireEvent.touchStart(element, {
      touches: [{ clientX: 250, clientY: 100, identifier: 1 }],
    });
    fireEvent.touchMove(element, {
      touches: [{ clientX: 100, clientY: 100, identifier: 1 }],
    });
    fireEvent.touchEnd(element);
    element.remove();
    expect(navigate).not.toHaveBeenCalled();
  },
);
