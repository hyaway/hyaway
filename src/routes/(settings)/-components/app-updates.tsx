// Copyright 2026 hyAway contributors
// SPDX-License-Identifier: Apache-2.0

import { useEffect, useRef, useState } from "react";
import {
  IconAlertTriangle,
  IconRefresh,
  IconRocket,
  IconThumbUpFilled,
} from "@tabler/icons-react";
import { Button } from "@/components/ui-primitives/button";
import { Spinner } from "@/components/ui-primitives/spinner";
import {
  ItemActions,
  ItemContent,
  ItemDescription,
  ItemTitle,
} from "@/components/ui-primitives/item";
import {
  Tooltip,
  TooltipContent,
  TooltipTrigger,
} from "@/components/ui-primitives/tooltip";
import { cn } from "@/lib/utils";
import { observeAppUpdates } from "@/lib/observe-app-updates";
import type { Readiness } from "@/lib/observe-app-updates";

const UPDATE_ICONS = [
  { id: "refresh", Icon: IconRefresh, hidden: "scale-75 rotate-45" },
  { id: "success", Icon: IconThumbUpFilled, hidden: "scale-75 -rotate-15" },
  { id: "update", Icon: IconRocket, hidden: "translate-y-1 scale-90" },
  { id: "warning", Icon: IconAlertTriangle, hidden: "scale-90" },
];

const UPDATE_FEEDBACK = {
  idle: { icon: IconRefresh, message: "" },
  checking: { icon: Spinner, message: "Checking for updates…" },
  current: { icon: IconThumbUpFilled, message: "Up to date" },
  available: {
    icon: IconRocket,
    message: "Apply the update and reload hyAway",
  },
  applying: { icon: Spinner, message: "Reloading…" },
  error: {
    icon: IconAlertTriangle,
    message: "Update check failed. Try again.",
  },
  applyError: { icon: IconAlertTriangle, message: "Reload failed. Try again." },
};

function waitForState(
  worker: ServiceWorker,
  target: "installed" | "activated",
  signal: AbortSignal,
) {
  return new Promise<void>((resolve, reject) => {
    function check() {
      if (signal.aborted) {
        reject(signal.reason);
      } else if (worker.state === target || worker.state === "activated") {
        resolve();
      } else if (worker.state === "redundant") {
        reject(new Error("The app update was discarded."));
      } else {
        return;
      }
      worker.removeEventListener("statechange", check);
      signal.removeEventListener("abort", check);
    }
    worker.addEventListener("statechange", check);
    signal.addEventListener("abort", check);
    check();
  });
}

export function AppUpdates() {
  const [retries, setRetries] = useState(0);
  const [readiness, setReadiness] = useState<Readiness>("preparing");
  const [status, setStatus] = useState<keyof typeof UPDATE_FEEDBACK>("idle");
  const { icon, message } = UPDATE_FEEDBACK[status];
  const apply =
    status === "available" || status === "applyError" || status === "applying";
  const busy = icon === Spinner;
  const pending = useRef<AbortController | null>(null);
  const feedbackTimer = useRef<number | undefined>(undefined);
  const initialWorker = useRef<ServiceWorker | null>(null);

  useEffect(() => {
    const controller = new AbortController();
    observeAppUpdates(
      controller.signal,
      (state, available, worker) => {
        initialWorker.current = worker;
        setReadiness(state);
        if (pending.current) return;
        if (available) setStatus("available");
        else
          setStatus((previous) =>
            previous === "available" ? "idle" : previous,
          );
      },
      retries > 0,
    );
    return () => {
      controller.abort();
      pending.current?.abort();
      window.clearTimeout(feedbackTimer.current);
      pending.current = null;
    };
  }, [retries]);

  async function handleUpdate() {
    if (pending.current) return;
    window.clearTimeout(feedbackTimer.current);
    function showResult(result: keyof typeof UPDATE_FEEDBACK) {
      setStatus(result);
      if (result !== "current" && result !== "error") return;
      feedbackTimer.current = window.setTimeout(() => {
        setStatus((previous) => (previous === result ? "idle" : previous));
      }, 3000);
    }

    const controller = new AbortController();
    const { signal } = controller;
    pending.current = controller;
    let registration: ServiceWorkerRegistration | undefined;
    let reloading = false;
    function retryStatus(): keyof typeof UPDATE_FEEDBACK {
      if (!apply && registration?.waiting) return "available";
      if (
        apply &&
        (reloading ||
          registration?.waiting ||
          (registration?.active &&
            registration.active !== initialWorker.current))
      )
        return "applyError";
      return "error";
    }
    const timeout = window.setTimeout(() => {
      controller.abort();
      pending.current = null;
      console.error("App update timed out");
      showResult(retryStatus());
    }, 30000);
    const spinner = window.setTimeout(
      () => setStatus(apply ? "applying" : "checking"),
      300,
    );
    signal.addEventListener(
      "abort",
      () => {
        window.clearTimeout(spinner);
        window.clearTimeout(timeout);
      },
      { once: true },
    );
    try {
      registration = await navigator.serviceWorker.getRegistration();
      signal.throwIfAborted();
      if (!registration?.active)
        throw new Error("App updates are not registered.");
      if (apply) {
        const worker = registration.waiting ?? registration.active;
        if (registration.waiting) worker.postMessage({ type: "SKIP_WAITING" });
        await waitForState(worker, "activated", signal);
        signal.throwIfAborted();
        if (registration.active !== worker || worker === initialWorker.current)
          throw new Error("The selected update is no longer active.");
        window.location.reload();
        // Keep the watchdog armed until navigation actually replaces this page.
        reloading = true;
        return;
      }
      if (!registration.waiting && !registration.installing) {
        await registration.update();
        signal.throwIfAborted();
      }
      if (!registration.waiting && registration.installing) {
        await waitForState(registration.installing, "installed", signal);
      }
      signal.throwIfAborted();
      showResult(
        registration.waiting || registration.active !== initialWorker.current
          ? "available"
          : "current",
      );
    } catch (error) {
      if (signal.aborted) return;
      console.error("App update failed", error);
      showResult(retryStatus());
    } finally {
      if (!reloading && pending.current === controller) {
        pending.current = null;
        controller.abort();
      }
    }
  }

  return (
    <>
      <ItemContent>
        <ItemTitle>{import.meta.env.APP_BUILD}</ItemTitle>
        <ItemDescription role="status">
          {readiness === "ready"
            ? "Available offline"
            : readiness === "preparing"
              ? "Preparing offline access…"
              : "Offline access unavailable"}
        </ItemDescription>
      </ItemContent>
      {readiness === "unavailable" && "serviceWorker" in navigator && (
        <ItemActions className="basis-full self-stretch @lg:basis-52">
          <Button
            variant="outline"
            className="h-auto min-h-11 w-full self-stretch"
            onClick={() => {
              setReadiness("preparing");
              setRetries((count) => count + 1);
            }}
          >
            <IconRefresh />
            Retry
          </Button>
        </ItemActions>
      )}
      {readiness === "ready" && (
        <ItemActions className="basis-full self-stretch @lg:basis-52">
          <Tooltip>
            <TooltipTrigger
              closeOnClick={false}
              render={
                <Button
                  variant="outline"
                  className="h-auto min-h-11 w-full self-stretch"
                  aria-disabled={busy}
                  onClick={handleUpdate}
                >
                  <span aria-hidden="true" className="grid size-5">
                    {busy && (
                      <Spinner className="col-start-1 row-start-1 size-5 motion-reduce:animate-none" />
                    )}
                    {UPDATE_ICONS.map(({ id, Icon, hidden }) => (
                      <Icon
                        key={id}
                        className={cn(
                          "col-start-1 row-start-1 size-5 motion-safe:transition-[opacity,scale,rotate,translate] motion-safe:duration-200 motion-safe:ease-out",
                          Icon !== icon && ["opacity-0", hidden],
                        )}
                      />
                    ))}
                  </span>
                  {apply ? "Update and reload" : "Check for updates"}
                </Button>
              }
            />
            {message && <TooltipContent>{message}</TooltipContent>}
          </Tooltip>
          <span className="sr-only" aria-live="polite">
            {message}
          </span>
        </ItemActions>
      )}
    </>
  );
}
