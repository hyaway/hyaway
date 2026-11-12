// Copyright 2026 hyAway contributors
// SPDX-License-Identifier: Apache-2.0

import { expect, test } from "vitest";
import { resolveFileTagOperation } from "./file-tag-operations";
import type {
  FileTagOperation,
  FileTagServices,
  FileTagTarget,
} from "./file-tag-operations";
import {
  ContentUpdateAction,
  ServiceType,
  TagStatus,
} from "@/integrations/hydrus-api/models";

const operation: FileTagOperation = {
  type: "add",
  serviceKey: "local",
  tag: "reviewed",
};
const services: FileTagServices = {
  status: "success",
  byKey: {
    local: {
      type: ServiceType.LOCAL_TAG_DOMAIN,
      name: "Tags",
      type_pretty: "local tags",
    },
    remote: {
      type: ServiceType.TAG_REPOSITORY,
      name: "Remote",
      type_pretty: "repository",
    },
  },
};
const ready = { canEditTags: true, services, isPending: false };
function target(tags: Array<string>): FileTagTarget {
  return {
    file_id: 42,
    tags: {
      local: {
        storage_tags: { [TagStatus.CURRENT]: tags },
        display_tags: { [TagStatus.CURRENT]: ["display-only"] },
      },
    },
  };
}

test.each([
  ["add", [], ContentUpdateAction.ADD, false],
  ["remove", ["reviewed"], ContentUpdateAction.DELETE, true],
] as const)(
  "%s resolves explicit change and prior membership",
  (type, tags, action, previousHasTag) => {
    expect(
      resolveFileTagOperation({ ...operation, type }, target([...tags]), ready),
    ).toEqual({
      status: "ready",
      action,
      previousHasTag,
    });
  },
);

test.each([
  ["add", ["reviewed"]],
  ["remove", []],
] as const)("%s is unchanged when already satisfied", (type, tags) => {
  expect(
    resolveFileTagOperation({ ...operation, type }, target([...tags]), ready),
  ).toEqual({ status: "unchanged" });
});

test("storage mappings, not display tags, determine membership", () => {
  expect(
    resolveFileTagOperation(
      { ...operation, tag: "display-only" },
      target([]),
      ready,
    ),
  ).toMatchObject({
    status: "ready",
    previousHasTag: false,
  });
});

test.each(["add", "remove"] as const)(
  "unknown %s permits best-effort writes without inventing prior membership",
  (type) => {
    expect(
      resolveFileTagOperation({ ...operation, type }, { file_id: 42 }, ready),
    ).toEqual({
      status: "ready",
      action:
        type === "add" ? ContentUpdateAction.ADD : ContentUpdateAction.DELETE,
      previousHasTag: undefined,
    });
  },
);

test("a known tag map without a service entry means known empty mappings", () => {
  expect(
    resolveFileTagOperation(operation, { file_id: 42, tags: {} }, ready),
  ).toMatchObject({ status: "ready", previousHasTag: false });
  expect(
    resolveFileTagOperation(
      { ...operation, type: "remove" },
      { file_id: 42, tags: {} },
      ready,
    ),
  ).toEqual({ status: "unchanged" });
});

test.each([
  [{ canEditTags: undefined }, "permissions-loading"],
  [{ canEditTags: false }, "missing-permission"],
  [{ services: { status: "pending" } }, "services-loading"],
  [{ services: { status: "error" } }, "services-failed"],
  [{ isPending: true }, "pending"],
] as const)("refuses unavailable capabilities %j", (capabilities, reason) => {
  expect(
    resolveFileTagOperation(operation, target([]), {
      ...ready,
      ...capabilities,
    }),
  ).toMatchObject({ status: "unavailable", reason });
});

test.each([
  [{ serviceKey: "" }, "service-required"],
  [{ tag: " \n " }, "invalid-tag"],
  [{ serviceKey: "missing" }, "service-missing"],
  [{ serviceKey: "remote" }, "unsupported-service"],
] as const)("refuses invalid operation %j", (fields, reason) => {
  expect(
    resolveFileTagOperation({ ...operation, ...fields }, target([]), ready),
  ).toMatchObject({ status: "unavailable", reason });
});

test.each([0, -1, 1.5, NaN, Infinity, Number.MAX_SAFE_INTEGER + 1])(
  "refuses invalid file ID %s",
  (file_id) => {
    expect(
      resolveFileTagOperation(operation, { file_id }, ready),
    ).toMatchObject({ status: "unavailable", reason: "invalid-file" });
  },
);

test("unsupported operations throw instead of silently removing a tag", () => {
  expect(() =>
    resolveFileTagOperation(
      // @ts-expect-error Unsupported operations must not silently become Remove.
      { ...operation, type: "toggle" },
      target([]),
      ready,
    ),
  ).toThrow("Unhandled file tag operation.");
});
