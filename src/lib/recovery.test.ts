// Copyright 2026 hyAway contributors
// SPDX-License-Identifier: Apache-2.0
// @vitest-environment jsdom

import { readFileSync } from "node:fs";
import { runInNewContext } from "node:vm";
import { beforeEach, expect, it, vi } from "vitest";

const connection = "hyaway-hydrus-api-token-storage";
const pin = "hyaway-pin-lock";

beforeEach(() => {
  localStorage.clear();
  sessionStorage.clear();
  for (const key of [connection, pin, "hyaway-history", "unrelated"]) {
    localStorage.setItem(key, "{");
  }
  sessionStorage.setItem("hyaway-review-queue-state", "{");
  sessionStorage.setItem("hyaway-pin-unlocked", "true");
  const html = readFileSync("public/recovery/index.html", "utf8");
  document.body.innerHTML = new DOMParser().parseFromString(
    html,
    "text/html",
  ).body.innerHTML;
  // The utility runs without Vite or any app imports.
  runInNewContext(readFileSync("public/recovery/recovery.js", "utf8"), {
    document,
    location,
    navigator,
    localStorage,
    sessionStorage,
    window: {},
    AbortController,
    setTimeout,
    clearTimeout,
  });
  document.querySelector("output")!.scrollIntoView = vi.fn();
});

it("clears malformed app data but keeps the connection and PIN locked", () => {
  document.getElementById("data")!.click();
  expect(Object.keys(localStorage).sort()).toEqual([
    connection,
    pin,
    "unrelated",
  ]);
  expect(sessionStorage.length).toBe(0);
});

it("removes only the connection", () => {
  document.getElementById("connection")!.click();
  expect(localStorage.getItem(connection)).toBeNull();
  expect(localStorage.getItem(pin)).toBe("{");
  expect(localStorage.getItem("hyaway-history")).toBe("{");
});

it("deletes all hyAway data in one click and preserves unrelated storage", async () => {
  document.getElementById("all")!.click();
  await vi.waitFor(() =>
    expect(Object.keys(localStorage)).toEqual(["unrelated"]),
  );
  expect(sessionStorage.length).toBe(0);
});
