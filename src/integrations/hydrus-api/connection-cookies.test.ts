// Copyright 2026 hyAway contributors
// SPDX-License-Identifier: Apache-2.0
// @vitest-environment jsdom
// @vitest-environment-options {"url":"https://gallery.example.org/search"}

import { afterEach, describe, expect, it, vi } from "vitest";
import { consumeConnectionCookies } from "./connection-cookies";
import { useAuthStore } from "./hydrus-config-store";

const key = "a".repeat(64);
const endpoint = "https://example.org/hydrus";
const { actions } = useAuthStore.getState();

function provision(url: string, accessKey?: string) {
  document.cookie = `__Host-hyaway_api_endpoint=${url}; Path=/; Secure`;
  if (accessKey) {
    document.cookie = `__Host-hyaway_api_access_key=${accessKey}; Path=/; Secure`;
  }
}

afterEach(() => {
  vi.restoreAllMocks();
  actions.reset();
  document.cookie = "other=; Max-Age=0; Path=/";
});

describe("consumeConnectionCookies", () => {
  it("clears the launch fragment even when the cookies have expired", () => {
    const state = { page: 2 };
    window.history.replaceState(
      state,
      "",
      "/search?page=2#hyaway-import-connection-cookies",
    );
    const length = window.history.length;

    consumeConnectionCookies();

    expect(window.location.href).toBe(
      "https://gallery.example.org/search?page=2",
    );
    expect(window.history.state).toEqual(state);
    expect(window.history.length).toBe(length);
  });

  it("persists the pair once and preserves manual edits until another sign-in", async () => {
    document.cookie = "other=keep; Path=/";
    provision(encodeURIComponent(`${endpoint}/`), key);
    consumeConnectionCookies();
    expect(document.cookie).toBe("other=keep");
    await useAuthStore.persist.rehydrate();
    expect(useAuthStore.getState()).toMatchObject({
      api_endpoint: endpoint,
      api_access_key: key,
    });

    const manualKey = "b".repeat(64);
    actions.setApiCredentials(manualKey, "https://manual.example.org");
    actions.setSessionKey("old-session");
    consumeConnectionCookies();
    expect(useAuthStore.getState().api_access_key).toBe(manualKey);

    provision(endpoint, key);
    consumeConnectionCookies();
    expect(useAuthStore.getState()).toMatchObject({
      api_endpoint: endpoint,
      api_access_key: key,
      sessionKey: "",
    });
  });

  it.each([
    [endpoint, undefined],
    [endpoint, "z".repeat(64)],
    ["ftp://example.org", key],
    ["https://user@example.org", key],
    ["%zz", key],
  ])(
    "discards an invalid pair for %s without changing credentials",
    (url, accessKey) => {
      const warn = vi.spyOn(console, "warn").mockImplementation(() => {});
      actions.setApiCredentials(key, "https://original.example.org");
      const original = useAuthStore.getState();
      provision(url, accessKey);
      consumeConnectionCookies();
      expect(warn).toHaveBeenCalledOnce();
      expect(useAuthStore.getState()).toBe(original);
      expect(document.cookie).toBe("");
    },
  );
});
