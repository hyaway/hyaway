// Copyright 2026 hyAway contributors
// SPDX-License-Identifier: Apache-2.0

// Polyfills - must be imported before any other code
import "./lib/polyfills/request-idle-callback.ts";

import { StrictMode } from "react";
import ReactDOM from "react-dom/client";
import { RouterProvider, createRouter } from "@tanstack/react-router";

import * as TanStackQueryProvider from "./integrations/tanstack-query/root-provider.tsx";
import { ErrorBoundary } from "./components/error-boundary.tsx";

// Import the generated route tree
import { routeTree } from "./routeTree.gen";

import "./styles.css";
import { RouteError } from "./components/route-error.tsx";
import { rememberPageWorker } from "./lib/observe-app-updates";

if (import.meta.env.PROD) void rememberPageWorker();

if (
  window.location.hash === "#import-connection" &&
  !/(^|\.)hyaway\.com\.?$/.test(window.location.hostname)
) {
  const { consumeConnectionCookies } =
    await import("./integrations/hydrus-api/connection-cookies");
  consumeConnectionCookies();
}

// Create a new router instance
const TanStackQueryProviderContext = TanStackQueryProvider.getContext();
const router = createRouter({
  routeTree,
  context: {
    ...TanStackQueryProviderContext,
  },
  defaultPreload: "intent",
  defaultPreloadDelay: 0,
  scrollRestoration: true,
  defaultStructuralSharing: true,
  defaultPreloadStaleTime: 0,
  defaultErrorComponent: ({ error, reset }) => (
    <RouteError error={error} reset={reset} />
  ),
});

// Register the router instance for type safety
declare module "@tanstack/react-router" {
  interface Register {
    router: typeof router;
  }
}

// Render the app
const rootElement = document.getElementById("app");
if (rootElement && !rootElement.innerHTML) {
  const root = ReactDOM.createRoot(rootElement);
  root.render(
    <StrictMode>
      <ErrorBoundary>
        <TanStackQueryProvider.Provider {...TanStackQueryProviderContext}>
          <RouterProvider router={router} />
        </TanStackQueryProvider.Provider>
      </ErrorBoundary>
    </StrictMode>,
  );
}
