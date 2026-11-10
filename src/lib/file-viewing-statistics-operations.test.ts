// Copyright 2026 hyAway contributors
// SPDX-License-Identifier: Apache-2.0

import { expect, test } from "vitest";
import { resolveFileViewingStatisticsOperation } from "./file-viewing-statistics-operations";
import type {
  FileViewingStatisticsOperation,
  FileViewingStatisticsTarget,
} from "./file-viewing-statistics-operations";
import { CanvasType } from "@/integrations/hydrus-api/models";

const ready = { canEditTimes: true, isPending: false };
function target(views = 5, viewtime = 12.5): FileViewingStatisticsTarget {
  return {
    file_id: 42,
    file_viewing_statistics: [
      {
        canvas_type: CanvasType.CLIENT_API,
        canvas_type_pretty: "Client API",
        views,
        viewtime,
        last_viewed_timestamp: 123,
      },
    ],
  };
}

test.each([
  ["clearViews", { views: 0, viewtime: 12.5 }],
  ["clearViewtime", { views: 5, viewtime: 0 }],
] satisfies Array<
  [FileViewingStatisticsOperation, { views: number; viewtime: number }]
>)("%s clears only its requested value", (operation, values) => {
  expect(
    resolveFileViewingStatisticsOperation(operation, target(), ready),
  ).toEqual({ status: "ready", ...values });
});

test.each(["clearViews", "clearViewtime"] as const)(
  "%s is unchanged when already zero or a known statistics list has no Client API entry",
  (operation) => {
    expect(
      resolveFileViewingStatisticsOperation(operation, target(0, 0), ready),
    ).toEqual({ status: "unchanged" });
    expect(
      resolveFileViewingStatisticsOperation(
        operation,
        { file_id: 42, file_viewing_statistics: [] },
        ready,
      ),
    ).toEqual({ status: "unchanged" });
    const otherCanvas = target();
    if (!otherCanvas.file_viewing_statistics)
      throw new Error("Missing test statistics");
    otherCanvas.file_viewing_statistics[0].canvas_type =
      CanvasType.MEDIA_VIEWER;
    expect(
      resolveFileViewingStatisticsOperation(operation, otherCanvas, ready),
    ).toEqual({ status: "unchanged" });
  },
);

test.each([0, -1, 1.5, NaN, Infinity, Number.MAX_SAFE_INTEGER + 1])(
  "rejects invalid file ID %s",
  (fileId) => {
    expect(
      resolveFileViewingStatisticsOperation(
        "clearViews",
        { ...target(), file_id: fileId },
        ready,
      ),
    ).toMatchObject({
      status: "unavailable",
      reason: "invalid-file",
    });
  },
);

test.each([
  [{ canEditTimes: undefined, isPending: false }, "permissions-loading"],
  [{ canEditTimes: false, isPending: false }, "missing-permission"],
  [{ canEditTimes: true, isPending: true }, "pending"],
] as const)("reports unavailable capabilities %j", (capabilities, reason) => {
  expect(
    resolveFileViewingStatisticsOperation("clearViews", target(), capabilities),
  ).toMatchObject({ status: "unavailable", reason });
});

test("unknown statistics are not converted into zero values", () => {
  expect(
    resolveFileViewingStatisticsOperation("clearViews", { file_id: 42 }, ready),
  ).toMatchObject({
    status: "unavailable",
    reason: "metadata-required",
  });
});

test.each([
  [-1, 1],
  [1.5, 1],
  [NaN, 1],
  [Infinity, 1],
  [Number.MAX_SAFE_INTEGER + 1, 1],
  [1, -1],
  [1, NaN],
  [1, Infinity],
])("rejects invalid statistics views=%s viewtime=%s", (views, viewtime) => {
  for (const operation of ["clearViews", "clearViewtime"] as const) {
    expect(
      resolveFileViewingStatisticsOperation(
        operation,
        target(views, viewtime),
        ready,
      ),
    ).toMatchObject({
      status: "unavailable",
      reason: "invalid-statistics",
    });
  }
});

test("unsupported operations do not fall through to a different clear", () => {
  expect(() =>
    // @ts-expect-error Unsupported operations must not silently become clearViewtime.
    resolveFileViewingStatisticsOperation("clearAll", target(), ready),
  ).toThrow("Unhandled viewing-statistics operation.");
});
