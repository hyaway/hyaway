// Copyright 2026 hyAway contributors
// SPDX-License-Identifier: Apache-2.0
// @vitest-environment jsdom

import {
  act,
  cleanup,
  render,
  renderHook,
  screen,
} from "@testing-library/react";
import { afterEach, beforeEach, expect, test, vi } from "vitest";
import { useReviewQueueActions } from "@/stores/review-queue-store";
import { AppSidebar } from "./app-sidebar";
import type { ReactNode } from "react";

vi.mock("./theme-switcher", () => ({ SidebarThemeSwitcher: () => null }));
vi.mock("@/integrations/hydrus-api/queries/permissions", () => ({
  usePermissions: () => ({ hasPermission: () => true, isFetched: true }),
}));
vi.mock("@/stores/pin-lock-store", () => ({
  useIsPinEnabled: () => false,
  usePinLockActions: () => ({ lock: vi.fn() }),
}));
vi.mock("@/components/ui-primitives/sidebar", () => {
  const Container = ({ children }: { children?: ReactNode }) => (
    <div>{children}</div>
  );
  return {
    SidebarContent: Container,
    SidebarFooter: Container,
    SidebarGroup: Container,
    SidebarGroupLabel: Container,
    SidebarHeader: Container,
    SidebarMenu: Container,
    SidebarMenuBadge: Container,
    SidebarMenuItem: Container,
    SidebarRail: () => null,
    SidebarMenuLinkButton: ({
      to,
      children,
    }: {
      to: string;
      children: ReactNode;
    }) => <a href={to}>{children}</a>,
  };
});

vi.setConfig({ testTimeout: 2000, hookTimeout: 2000 });
let actions: ReturnType<typeof useReviewQueueActions>;
beforeEach(() => {
  actions = renderHook(useReviewQueueActions).result.current;
  act(() => actions.clearQueue());
});
afterEach(() => {
  cleanup();
  act(() => actions.clearQueue());
});
test("points Review navigation at Setup when empty, Results once concluded, and Review for an active queue", () => {
  render(<AppSidebar />);
  const review = screen.getByRole("link", { name: /Review queue/ });
  expect(review.getAttribute("href")).toBe("/review/setup");
  act(() => {
    actions.setQueue([42]);
    actions.skipToEnd();
  });
  expect(review.getAttribute("href")).toBe("/review/results");
  act(() => actions.setQueue([43]));
  expect(review.getAttribute("href")).toBe("/review");
  act(() => actions.clearQueue());
  expect(review.getAttribute("href")).toBe("/review/setup");
});
