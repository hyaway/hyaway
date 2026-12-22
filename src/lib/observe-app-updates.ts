// Copyright 2026 hyAway contributors
// SPDX-License-Identifier: Apache-2.0

export type Readiness = "preparing" | "ready" | "unavailable";

// Keep the page's original worker across client-side route changes.
const pageWorkers = new WeakMap<ServiceWorkerRegistration, ServiceWorker>();

export async function rememberPageWorker() {
  if (!("serviceWorker" in navigator)) return;
  try {
    const controller = navigator.serviceWorker.controller;
    const registration = await navigator.serviceWorker.ready;
    const worker = controller ?? registration.active;
    if (worker) pageWorkers.set(registration, worker);
  } catch (error) {
    console.error("Unable to identify the initial app worker", error);
  }
}

export function observeAppUpdates(
  signal: AbortSignal,
  notify: (
    readiness: Readiness,
    available: boolean,
    initialWorker: ServiceWorker | null,
  ) => void,
  retry = false,
) {
  async function observe() {
    const timeout = window.setTimeout(
      () => notify("unavailable", false, null),
      retry ? 30000 : 10000,
    );
    const clearTimeout = () => window.clearTimeout(timeout);
    signal.addEventListener("abort", clearTimeout, { once: true });
    try {
      let registration = retry
        ? await navigator.serviceWorker.register("/sw.js", { scope: "/" })
        : await navigator.serviceWorker.getRegistration();
      if (!registration) {
        signal.throwIfAborted();
        registration = await navigator.serviceWorker.ready;
      }
      if (signal.aborted) return;

      let initialWorker = pageWorkers.get(registration) ?? null;
      const sync = () => {
        if (registration.active?.state === "activated") {
          clearTimeout();
          if (!initialWorker) {
            initialWorker = registration.active;
            pageWorkers.set(registration, initialWorker);
          }
          notify(
            "ready",
            !!registration.waiting || registration.active !== initialWorker,
            initialWorker,
          );
        } else if (!initialWorker || !registration.active) {
          const preparing =
            registration.active ||
            registration.installing ||
            registration.waiting;
          if (!preparing) clearTimeout();
          notify(preparing ? "preparing" : "unavailable", false, initialWorker);
        }
      };

      const watch = () => {
        for (const worker of [
          registration.installing,
          registration.waiting,
          registration.active,
        ]) {
          worker?.addEventListener("statechange", sync, { signal });
        }
        sync();
      };
      registration.addEventListener("updatefound", watch, { signal });
      navigator.serviceWorker.addEventListener("controllerchange", watch, {
        signal,
      });
      watch();
    } catch (error) {
      clearTimeout();
      if (signal.aborted) return;
      console.error("Unable to determine offline readiness", error);
      notify("unavailable", false, null);
    }
  }

  if (!("serviceWorker" in navigator)) {
    notify("unavailable", false, null);
  } else if (document.readyState === "complete") {
    void observe();
  } else {
    window.addEventListener("load", observe, { once: true, signal });
  }
}
