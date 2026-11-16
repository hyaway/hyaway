// Copyright 2026 hyAway contributors
// SPDX-License-Identifier: Apache-2.0

import type { ComponentProps } from "react";
import type { ThumbnailCommand } from "./thumbnail-action-executor";
import type {
  RatingServiceInfo,
  RatingValue,
} from "@/integrations/hydrus-api/models";
import {
  getDislikeColors,
  getIncDecPositiveColors,
  getLikeColors,
  getNumericalFilledColors,
} from "@/components/ratings/rating-colors";
import { CrossedOutIcon } from "@/components/ratings/crossed-out-icon";
import { useShapeIcons } from "@/components/ratings/use-shape-icons";
import { Button } from "@/components/ui-primitives/button";
import {
  isIncDecRatingService,
  isLikeRatingService,
} from "@/integrations/hydrus-api/models";
import { getThemeAdjustedColorFromHex } from "@/lib/color-utils";
import { cn } from "@/lib/utils";
import { useActiveTheme } from "@/stores/theme-store";

type RatingAction = NonNullable<ThumbnailCommand["rating"]>;

function getPresetColors(service: RatingServiceInfo, value: RatingValue) {
  return isLikeRatingService(service)
    ? value === false
      ? getDislikeColors(service)
      : getLikeColors(service)
    : getNumericalFilledColors(service);
}

export function ThumbnailRatingServiceIcon({
  serviceKey,
  service,
  className,
}: {
  serviceKey: string;
  service: RatingServiceInfo;
  className?: string;
}) {
  const counter = isIncDecRatingService(service);
  const shapes = useShapeIcons(
    serviceKey,
    counter ? "incDecServiceIcon" : service.star_shape,
  );
  const Icon = counter ? shapes.filled : shapes.outline;
  const colors = counter ? getIncDecPositiveColors(service) : undefined;

  return (
    <Icon
      className={cn("size-6 shrink-0 opacity-100", className, shapes.className)}
      style={colors ? { color: colors.brush, stroke: colors.pen } : undefined}
    />
  );
}

export function ThumbnailRatingActionButton({
  rating,
  className,
  style,
  ...props
}: ComponentProps<typeof Button> & { rating: RatingAction }) {
  const theme = useActiveTheme();
  const colors =
    rating.operation.type === "adjust"
      ? getIncDecPositiveColors(rating.service)
      : getPresetColors(rating.service, rating.operation.value);
  const color = getThemeAdjustedColorFromHex(colors?.brush, theme);

  return (
    <Button
      {...props}
      aria-pressed={
        rating.operation.type === "set"
          ? rating.value === rating.operation.value
          : undefined
      }
      className={cn(
        className,
        color &&
          "hover:bg-[color-mix(in_srgb,var(--rating-action-color)_20%,transparent)] focus-visible:bg-[color-mix(in_srgb,var(--rating-action-color)_20%,transparent)] dark:hover:bg-[color-mix(in_srgb,var(--rating-action-color)_20%,transparent)] dark:focus-visible:bg-[color-mix(in_srgb,var(--rating-action-color)_20%,transparent)]",
      )}
      style={color ? { ...style, "--rating-action-color": color } : style}
    >
      <RatingActionIcon rating={rating} className="size-5" />
    </Button>
  );
}

export function ThumbnailCommandIcon({
  command,
  className,
}: {
  command: ThumbnailCommand;
  className?: string;
}) {
  return command.rating ? (
    <RatingActionIcon
      rating={command.rating}
      className={cn("size-6", className)}
      showValue={false}
    />
  ) : (
    <command.icon className={className} />
  );
}

function RatingActionIcon({
  rating,
  className,
  showValue = true,
}: {
  rating: RatingAction;
  className?: string;
  showValue?: boolean;
}) {
  const { service, value, operation } = rating;
  const shapes = useShapeIcons(
    operation.serviceKey,
    operation.type === "adjust" ? "incDecServiceIcon" : service.star_shape,
  );
  const active = operation.type === "set" && value === operation.value;
  const numerical =
    operation.type === "set" && typeof operation.value === "number";
  const Icon =
    active || operation.type === "adjust" ? shapes.filled : shapes.outline;
  const colors =
    operation.type === "set"
      ? getPresetColors(service, operation.value)
      : getIncDecPositiveColors(service);
  const iconStyle =
    (active || operation.type === "adjust") && colors
      ? { color: colors.brush, stroke: colors.pen }
      : undefined;
  const suffix =
    operation.type === "adjust"
      ? operation.delta === 1
        ? "+"
        : "-"
      : typeof operation.value === "number"
        ? operation.value
        : undefined;
  const icon = (
    <Icon
      className={cn(
        "shrink-0",
        className,
        shapes.className,
        numerical && "opacity-100",
      )}
      style={iconStyle}
    />
  );

  return (
    <span aria-hidden className="inline-flex shrink-0 items-center gap-0.5">
      {operation.type === "set" && operation.value === false ? (
        <CrossedOutIcon
          backslashClassName="absolute -inset-1 size-7"
          style={iconStyle}
        >
          {icon}
        </CrossedOutIcon>
      ) : (
        icon
      )}
      {showValue && suffix !== undefined && (
        <span className="text-xs tabular-nums">{suffix}</span>
      )}
    </span>
  );
}
