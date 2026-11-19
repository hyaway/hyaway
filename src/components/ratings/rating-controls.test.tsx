// Copyright 2026 hyAway contributors
// SPDX-License-Identifier: Apache-2.0
// @vitest-environment jsdom

import { cleanup, fireEvent, render, screen } from "@testing-library/react";
import { afterEach, expect, test, vi } from "vitest";
import { ServiceType } from "@/integrations/hydrus-api/models";
import {
  IncDecRatingControl,
  LikeDislikeControl,
  NumericalRatingControl,
} from "./rating-controls";
import type { IncDecRatingServiceInfo } from "@/integrations/hydrus-api/models";

vi.mock("@/stores/theme-store", () => ({ useActiveTheme: () => "light" }));
vi.mock("@/integrations/hydrus-api/queries/service-rating-svg", () => ({
  useServiceRatingSvgQuery: () => ({ data: undefined, isLoading: false }),
}));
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

test("rating controls compose their button element without changing explicit values", () => {
  const onChange = vi.fn();
  const { rerender } = render(
    <LikeDislikeControl
      value={null}
      serviceKey="likes"
      starShape="heart"
      onChange={onChange}
      buttonRender={<button data-composed />}
    />,
  );
  const like = screen.getByRole("button", { name: "Like" });
  expect(like.hasAttribute("data-composed")).toBe(true);
  fireEvent.click(like);
  expect(onChange).toHaveBeenLastCalledWith(true);
  rerender(
    <NumericalRatingControl
      value={3}
      minStars={0}
      maxStars={5}
      serviceKey="stars"
      starShape="fat star"
      onChange={onChange}
      buttonRender={<button data-composed />}
    />,
  );
  fireEvent.click(
    screen.getByRole("button", { name: "Clear rating (was 3 of 5)" }),
  );
  expect(onChange).toHaveBeenLastCalledWith(null);
  rerender(
    <IncDecRatingControl
      value={3}
      service={service}
      onAdjust={onChange}
      buttonRender={<button data-composed />}
    />,
  );
  const increase = screen.getByRole("button", { name: "Increase" });
  expect(increase.hasAttribute("data-composed")).toBe(true);
  fireEvent.click(increase);
  expect(onChange).toHaveBeenLastCalledWith(1);
});
