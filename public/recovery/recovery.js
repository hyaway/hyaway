// Copyright 2026 hyAway contributors
// SPDX-License-Identifier: Apache-2.0

const connectionKey = "hyaway-hydrus-api-token-storage";
const pinKey = "hyaway-pin-lock";
const root = `${location.origin}/`;
const buttons = document.querySelectorAll("main button");
const statusOutput = document.querySelector("output");
const supportsWorkers = "serviceWorker" in navigator;

function clearData() {
  // Do not deserialize stores: a malformed value may be why the app won't start.
  sessionStorage.removeItem("tsr-scroll-restoration-v1_3");
  for (const key of Object.keys(sessionStorage)) {
    if (
      key.startsWith("tanstack_router_reload:") &&
      key.includes(`${root}assets/`)
    ) {
      sessionStorage.removeItem(key);
    }
  }
  for (const storage of [localStorage, sessionStorage]) {
    for (const key of Object.keys(storage)) {
      if (
        key.startsWith("hyaway-") &&
        key !== connectionKey &&
        key !== pinKey
      ) {
        storage.removeItem(key);
      }
    }
  }
}

function removeConnection() {
  localStorage.removeItem(connectionKey);
  if (location.protocol === "https:") {
    for (const name of [
      "__Host-hyaway_api_endpoint",
      "__Host-hyaway_api_access_key",
    ]) {
      document.cookie = `${name}=; Max-Age=0; Path=/; Secure; SameSite=Lax`;
    }
  }
}

async function appRegistration() {
  const registration = await navigator.serviceWorker.getRegistration(root);
  if (!registration) return;
  const workers = [
    registration.active,
    registration.waiting,
    registration.installing,
  ];
  if (
    registration.scope !== root ||
    workers.some((worker) => worker && worker.scriptURL !== `${root}sw.js`)
  ) {
    throw new Error("Another service worker controls this site.");
  }
  return registration;
}

async function resetOffline() {
  if (supportsWorkers) {
    const registration = await appRegistration();
    if (registration && !(await registration.unregister())) {
      throw new Error("Could not unregister the service worker.");
    }
  }
  // Workbox's default precache name includes the registration scope.
  if ("caches" in window) await caches.delete(`workbox-precache-v2-${root}`);
}

async function update(signal) {
  const registration = await appRegistration();
  signal.throwIfAborted();
  if (!registration)
    throw new Error("Open hyAway online to install offline access first.");
  const previous = registration.active;
  if (!registration.waiting && !registration.installing)
    await registration.update();
  signal.throwIfAborted();
  const worker =
    registration.installing ?? registration.waiting ?? registration.active;
  if (!worker)
    throw new Error("Installation failed. Try resetting offline access.");
  if (worker === previous && worker.state === "activated")
    return "Already up to date.";
  await new Promise((resolve, reject) => {
    function check() {
      if (worker.state === "installed")
        worker.postMessage({ type: "SKIP_WAITING" });
      if (worker.state === "activated" && registration.active === worker)
        resolve();
      if (worker.state === "redundant")
        reject(new Error("Update failed. Try again."));
    }
    worker.addEventListener("statechange", check, { signal });
    check();
  });
  return "Update installed. Open hyAway to use it.";
}

const actions = {
  async update() {
    const controller = new AbortController();
    let timer;
    try {
      const timeout = new Promise((_, reject) => {
        timer = setTimeout(
          () => reject(new Error("Timed out. Try again.")),
          30000,
        );
      });
      return await Promise.race([update(controller.signal), timeout]);
    } finally {
      clearTimeout(timer);
      controller.abort();
    }
  },
  async offline() {
    await resetOffline();
    return "Offline access reset.";
  },
  data() {
    clearData();
    return "Preferences cleared.";
  },
  connection() {
    removeConnection();
    return "Saved connection removed.";
  },
  async all() {
    await resetOffline();
    clearData();
    removeConnection();
    localStorage.removeItem(pinKey);
    return "Local hyAway data deleted.";
  },
};

function setBusy(busy) {
  for (const button of buttons) {
    button.disabled =
      busy || (!supportsWorkers && ["update", "offline"].includes(button.id));
  }
}

async function run(button) {
  setBusy(true);
  statusOutput.textContent = "Working…";
  try {
    statusOutput.textContent = await actions[button.id]();
  } catch (error) {
    statusOutput.textContent = `${button.textContent} failed. ${error.message}`;
  } finally {
    setBusy(false);
    statusOutput.scrollIntoView({ block: "nearest" });
  }
}

setBusy(false);
if (!supportsWorkers)
  statusOutput.textContent = "This browser cannot use offline access here.";
for (const button of buttons) {
  button.addEventListener("click", () => run(button));
}
