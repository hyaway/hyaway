// Copyright 2026 hyAway contributors
// SPDX-License-Identifier: Apache-2.0

import { useAuthStore } from "./hydrus-config-store";

const ENDPOINT = "__Host-hyaway_api_endpoint";
const ACCESS_KEY = "__Host-hyaway_api_access_key";

function parseEndpoint(value: string) {
  try {
    const endpoint = decodeURIComponent(value);
    const url = new URL(endpoint);
    if (
      /^https?:\/\//i.test(endpoint) &&
      !url.username &&
      !url.password &&
      !/[?#\\\s]/.test(endpoint)
    ) {
      return endpoint;
    }
  } catch (error) {
    if (!(error instanceof URIError || error instanceof TypeError)) throw error;
  }
  return null;
}

export function consumeConnectionCookies() {
  const url = new URL(window.location.href);
  url.hash = "";
  window.history.replaceState(window.history.state, "", url);

  let cookies: Array<string>;
  try {
    cookies = document.cookie.split(/;\s*/);
  } catch (error) {
    if (!(error instanceof DOMException && error.name === "SecurityError"))
      throw error;
    console.warn(
      "Cookie access is blocked; skipping Hydrus connection import.",
    );
    return;
  }

  const read = (name: string) =>
    cookies
      .find((cookie) => cookie.startsWith(`${name}=`))
      ?.slice(name.length + 1);
  const value = read(ENDPOINT);
  const key = read(ACCESS_KEY);
  if (value === undefined && key === undefined) return;

  const endpoint = value && parseEndpoint(value);
  if (endpoint && key && /^[a-f0-9]{64}$/i.test(key)) {
    useAuthStore.getState().actions.setApiCredentials(key, endpoint);
  } else {
    console.warn("Discarding invalid or incomplete Hydrus connection cookies.");
  }

  // Never leave half a pair to be combined with a later sign-in.
  for (const name of [ENDPOINT, ACCESS_KEY]) {
    document.cookie = `${name}=; Max-Age=0; Path=/; Secure; SameSite=Lax`;
  }
}
