// Copyright 2026 hyAway contributors
// SPDX-License-Identifier: Apache-2.0
// @vitest-environment jsdom

import { cleanup, fireEvent, render, screen } from "@testing-library/react";
import { afterEach, expect, test, vi } from "vitest";
import { IncDecRatingControl } from "./rating-controls";
import type { IncDecRatingServiceInfo } from "@/integrations/hydrus-api/models";
import { ServiceType } from "@/integrations/hydrus-api/models";

vi.mock("@/stores/theme-store", () => ({ useActiveTheme: () => "light" }));
const service = {
  name: "Count",
  type_pretty: "inc/dec",
  type: ServiceType.RATING_INC_DEC,
  star_shape: "incDecServiceIcon",
} satisfies IncDecRatingServiceInfo;
afterEach(cleanup);

test("count controls emit deltas rather than calculating new rating state", () => {
  const onAdjust = vi.fn();
  render(
    <IncDecRatingControl value={3} onAdjust={onAdjust} service={service} />,
  );
  fireEvent.click(screen.getByRole("button", { name: "Decrease" }));
  fireEvent.click(screen.getByRole("button", { name: "Increase" }));
  expect(onAdjust.mock.calls).toEqual([[-1], [1]]);
});

test("decrease remains disabled at zero", () => {
  const onAdjust = vi.fn();
  render(
    <IncDecRatingControl value={0} onAdjust={onAdjust} service={service} />,
  );
  fireEvent.click(screen.getByRole("button", { name: "Decrease" }));
  expect(onAdjust).not.toHaveBeenCalled();
  expect(
    screen.getByRole("button", { name: "Decrease" }).hasAttribute("disabled"),
  ).toBe(true);
});
