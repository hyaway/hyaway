// Copyright 2026 hyAway contributors
// SPDX-License-Identifier: Apache-2.0

export const SWIPE_CARD_DRAG_ELASTIC = 0.9;
export const SWIPE_CARD_MAX_ROTATION = 12;
export const SWIPE_CARD_ROTATION_DISTANCE = 200;
export const SWIPE_CARD_RETURN_DURATION = 0.25;
export const SWIPE_CARD_EXIT_DURATION = 0.2;
export const SWIPE_CARD_STACK_SCALE_STEP = 0.02;
// Linear Bezier time produces quadratic ease-in growth.
export const SWIPE_CARD_GROWTH_EASING = [1 / 3, 0, 2 / 3, 1 / 3] as const;
export const SWIPE_CARD_STACK_OFFSET = 8;
export const SWIPE_CARD_INTENT_START = 0.4;
export const SWIPE_CARD_HORIZONTAL_THRESHOLD_PERCENT = 20;

export const MEDIA_SWIPE_BOUNDARY_MAX_PULL = 32;
export const MEDIA_SWIPE_MAX_ROTATION = 6;
export const MEDIA_SWIPE_PIVOT_HEIGHT = 1.5;
// Appearance ratios are 0..1; intent start must be below 1.
export const MEDIA_SWIPE_INTENT_START = 0.4;
export const MEDIA_SWIPE_TINT_MAX_OPACITY = 0.05;
