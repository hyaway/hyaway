// Copyright 2026 hyAway contributors
// SPDX-License-Identifier: Apache-2.0

import slugify from "slug";
import { DAY_IN_MS, HOUR_IN_MS, MINUTE_IN_MS } from "./time-constants";

/** Length of truncated page_key suffix appended to slugs */
const PAGE_KEY_SUFFIX_LENGTH = 8;

/**
 * Normalizes punctuation to dashes before slugifying.
 * Converts common punctuation characters to dashes so they become
 * word separators instead of being stripped entirely.
 */
function normalizePunctuation(text: string): string {
  // Replace punctuation that should become word separators with dashes
  // This includes: . , ; : ! ? ' " ( ) [ ] { } / \ | @ # $ % ^ & * + = < > ~
  return text.replace(/[.,;:!?'"()[\]{}/\\|@#$%^&*+=<>~_]+/g, "-");
}

/**
 * Creates a URL-friendly slug from a page name with truncated page_key suffix.
 * The suffix ensures uniqueness when multiple pages have the same name.
 * @param name - The page name to slugify
 * @param pageKey - The page_key UUID to append as suffix
 * @returns URL-safe slug like "my-search-abc12345"
 */
export function createPageSlug(name: string, pageKey: string): string {
  const normalized = normalizePunctuation(name);
  const nameSlug = slugify(normalized, { lower: true });
  const keySuffix = pageKey.slice(0, PAGE_KEY_SUFFIX_LENGTH);
  return nameSlug ? `${nameSlug}-${keySuffix}` : keySuffix;
}

/**
 * Formats a byte count into a human-readable string with appropriate units.
 * @param bytes - The number of bytes to format
 * @returns Formatted string like "1.5 MB" or "0 Bytes"
 */
export function formatBytes(bytes: number | null | undefined): string | null {
  if (bytes === null || bytes === undefined) return null;
  if (bytes === 0) return "0 Bytes";
  const k = 1024;
  const sizes = ["Bytes", "KB", "MB", "GB"];
  const i = Math.floor(Math.log(bytes) / Math.log(k));
  return `${parseFloat((bytes / Math.pow(k, i)).toFixed(2))} ${sizes[i]}`;
}

let durationFormatter: Intl.DurationFormat | undefined;
let zeroDurationFormatter: Intl.DurationFormat | undefined;

/**
 * Formats a duration in milliseconds into a human-readable string.
 * @param ms - Duration in milliseconds
 * @returns Localized short-unit text, or null if input is null or undefined
 */
export function formatDuration(ms: number | null | undefined): string | null {
  if (ms === null || ms === undefined) return null;
  const totalSeconds = Math.floor(ms / 1000);
  const hours = Math.floor(totalSeconds / 3600);
  const minutes = Math.floor((totalSeconds % 3600) / 60);
  const seconds = totalSeconds % 60;

  if (
    Number.isFinite(ms) &&
    ms >= 0 &&
    typeof Intl.DurationFormat === "function"
  ) {
    if (totalSeconds === 0) {
      zeroDurationFormatter ??= new Intl.DurationFormat(undefined, {
        style: "short",
        secondsDisplay: "always",
      });
      return zeroDurationFormatter.format({ seconds: 0 });
    }
    durationFormatter ??= new Intl.DurationFormat(undefined, {
      style: "short",
    });
    return durationFormatter.format({ hours, minutes, seconds });
  }

  const parts: Array<string> = [];
  if (hours > 0) {
    parts.push(
      new Intl.NumberFormat(undefined, {
        style: "unit",
        unit: "hour",
      }).format(hours),
    );
  }
  if (minutes > 0) {
    parts.push(
      new Intl.NumberFormat(undefined, {
        style: "unit",
        unit: "minute",
      }).format(minutes),
    );
  }
  if (seconds > 0 || parts.length === 0) {
    parts.push(
      new Intl.NumberFormat(undefined, {
        style: "unit",
        unit: "second",
      }).format(seconds),
    );
  }
  return parts.join(" ");
}

const hoursFormatter = new Intl.NumberFormat(undefined, {
  style: "unit",
  unit: "hour",
  unitDisplay: "narrow",
});

const daysFormatter = new Intl.NumberFormat(undefined, {
  style: "unit",
  unit: "day",
  unitDisplay: "narrow",
});

/**
 * Formats hours into a compact human-readable string.
 * Shows days + hours when >= 24 hours.
 * @param hours - Number of hours
 * @returns Formatted string like "12h" or "2d 12h"
 */
export function formatHoursCompact(hours: number): string {
  if (hours < 24) {
    return hoursFormatter.format(hours);
  }
  const days = Math.floor(hours / 24);
  const remainingHours = hours % 24;
  if (remainingHours === 0) {
    return daysFormatter.format(days);
  }
  return `${daysFormatter.format(days)} ${hoursFormatter.format(remainingHours)}`;
}

/**
 * Formats viewtime (in seconds) into a compact human-readable string.
 * @param seconds - Number of seconds
 * @returns Formatted string like "5m", "2h", "1d 12h"
 */
export function formatViewtimeCompact(seconds: number): string {
  if (seconds < 60) {
    return `${Math.floor(seconds)}s`;
  }
  if (seconds < 3600) {
    return `${Math.floor(seconds / 60)}m`;
  }
  const hours = Math.floor(seconds / 3600);
  return formatHoursCompact(hours);
}

const RELATIVE_MONTH_IN_MS = 30 * DAY_IN_MS;

const relativeTimeFormatter = new Intl.RelativeTimeFormat(undefined, {
  numeric: "always",
  style: "narrow",
});

/**
 * Formats a timestamp into a compact relative time string.
 * @param timestamp - Unix timestamp in milliseconds
 * @returns Formatted string like "2h ago", "3d ago", "1mo ago"
 */
export function formatRelativeTimeCompact(timestamp: number): string {
  const diffMs = timestamp - Date.now();
  const absDiffMs = Math.abs(diffMs);

  if (absDiffMs < HOUR_IN_MS) {
    return relativeTimeFormatter.format(
      Math.trunc(diffMs / MINUTE_IN_MS),
      "minute",
    );
  }
  if (absDiffMs <= DAY_IN_MS) {
    return relativeTimeFormatter.format(
      Math.trunc(diffMs / HOUR_IN_MS),
      "hour",
    );
  }
  if (absDiffMs < RELATIVE_MONTH_IN_MS) {
    return relativeTimeFormatter.format(Math.trunc(diffMs / DAY_IN_MS), "day");
  }
  return relativeTimeFormatter.format(
    Math.trunc(diffMs / RELATIVE_MONTH_IN_MS),
    "month",
  );
}
