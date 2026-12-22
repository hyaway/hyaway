// Copyright 2026 hyAway contributors
// SPDX-License-Identifier: Apache-2.0

export type Readiness = "preparing" | "ready" | "unavailable";

// Keep the page's original worker across client-side route changes.
const pageWorkers = new WeakMap<ServiceWorkerRegistration, ServiceWorker>();

export function observeAppUpdates(
  signal: AbortSignal,
  notify: (
    readiness: Readiness,
    available: boolean,
    initialWorker: ServiceWorker | null,
  ) => void,
) {
  async function observe() {
    try {
      let registration = await navigator.serviceWorker.getRegistration();
      if (!registration) {
        signal.throwIfAborted();
        // Registration starts on load. Allow it to settle before reporting failure.
        const timeout = window.setTimeout(
          () => notify("unavailable", false, null),
          10000,
        );
        signal.addEventListener("abort", () => window.clearTimeout(timeout), {
          once: true,
        });
        registration = await navigator.serviceWorker.ready;
        window.clearTimeout(timeout);
      }
      if (signal.aborted) return;

      let initialWorker = pageWorkers.get(registration) ?? null;
      const sync = () => {
        if (registration.active?.state === "activated") {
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
