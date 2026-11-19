// Copyright 2026 hyAway contributors
// SPDX-License-Identifier: Apache-2.0
// @vitest-environment jsdom

import { QueryClient, QueryClientProvider } from "@tanstack/react-query";
import {
  cleanup,
  render,
  screen,
  waitFor,
  within,
} from "@testing-library/react";
import { afterEach, beforeEach, expect, test, vi } from "vitest";
import { getApiVersion } from "@/integrations/hydrus-api/api-client";
import { ApiEndpointCard } from "./api-endpoint-card";

vi.mock("@/integrations/hydrus-api/api-client", () => ({
  getApiVersion: vi.fn(),
}));

vi.mock("@/integrations/hydrus-api/hydrus-config-store", () => ({
  PRESET_ENDPOINT: "",
  useApiEndpoint: () => "http://127.0.0.1:45869",
  useAuthActions: () => ({ setApiCredentials: vi.fn() }),
}));

let queryClient: QueryClient;

beforeEach(() => {
  vi.clearAllMocks();
  queryClient = new QueryClient({
    defaultOptions: { queries: { retry: false, gcTime: Infinity } },
  });
});

afterEach(() => {
  cleanup();
  queryClient.clear();
});

function renderCard() {
  return render(
    <QueryClientProvider client={queryClient}>
      <ApiEndpointCard />
    </QueryClientProvider>,
  );
}

test.each([
  { hydrus_version: 691, version: 95 },
  { hydrus_version: 692, version: 95 },
  { hydrus_version: 676, version: 93 },
])(
  "warns about API $version regardless of Hydrus version $hydrus_version",
  async (data) => {
    vi.mocked(getApiVersion).mockResolvedValue(data);
    renderCard();

    const title = await screen.findByText("Hydrus security update required");
    const alert = title.closest('[role="alert"]');
    expect(alert?.textContent).toContain("API <96 / Hydrus <692");
    expect(
      screen.getByText("Endpoint is valid!").closest('[role="alert"]')
        ?.textContent,
    ).toContain(`Hydrus version: ${data.hydrus_version}`);
    expect(alert?.textContent).toContain(
      "Your version of Hydrus can be exploited through the Client API. Update to version 692 or newer.",
    );
    expect(alert?.classList.contains("text-destructive")).toBe(true);
    expect(screen.getAllByRole("alert")).toHaveLength(3);
    const featureAlert = screen.getByRole("alert", {
      name: "Hydrus is missing some hyAway features",
    });
    expect(
      within(featureAlert).getByText(
        /Closing remote Hydrus pages from hyAway will not work/,
      ),
    ).toBeTruthy();

    const link = screen.getByRole("link", {
      name: "Read the v692 security notice",
    });
    expect(link.getAttribute("href")).toBe(
      "https://hydrusnetwork.github.io/hydrus/getting_started_installing.html#v691_vuln",
    );
    expect(link.getAttribute("target")).toBe("_blank");
    expect(link.getAttribute("rel")).toBe("noopener noreferrer");
    expect(link.classList.contains("block")).toBe(true);
    expect(
      screen.getByText("Endpoint is valid!").closest('[role="alert"]')
        ?.nextElementSibling,
    ).toBe(alert);
    expect(
      screen
        .getByRole("button", { name: "Check endpoint" })
        .hasAttribute("disabled"),
    ).toBe(false);
  },
);

test.each([
  { hydrus_version: 691, version: 96, expectedAlerts: 2 },
  { hydrus_version: 692, version: 96, expectedAlerts: 2 },
  { hydrus_version: 696, version: 97, expectedAlerts: 1 },
])(
  "does not show a security warning for API $version (Hydrus $hydrus_version)",
  async ({ expectedAlerts, ...data }) => {
    vi.mocked(getApiVersion).mockResolvedValue(data);
    renderCard();

    await screen.findByText("Endpoint is valid!");
    expect(screen.queryByText("Hydrus security update required")).toBeNull();
    expect(screen.queryByRole("link", { name: /security notice/ })).toBeNull();
    expect(screen.getAllByRole("alert")).toHaveLength(expectedAlerts);
  },
);

test.each([
  {
    hydrus_version: 675,
    version: 92,
    compatibilityTitle: "Hydrus is missing some hyAway features",
    compatibilityMessage:
      "hyAway uses a lot of newer Hydrus Client API features.",
  },
  {
    hydrus_version: 606,
    version: 77,
    compatibilityTitle: "Hydrus is missing many hyAway features",
    compatibilityMessage:
      "Your Hydrus client is missing Client API features that hyAway uses",
  },
  {
    hydrus_version: 583,
    version: 65,
    compatibilityTitle: "Hydrus is too old for most hyAway features",
    compatibilityMessage:
      "Most of hyAway will not work correctly until Hydrus is updated.",
  },
])(
  "shows separate security and feature alerts for API $version",
  async ({
    hydrus_version,
    version,
    compatibilityTitle,
    compatibilityMessage,
  }) => {
    vi.mocked(getApiVersion).mockResolvedValue({ hydrus_version, version });
    renderCard();

    await screen.findByText("Hydrus security update required");
    const securityAlert = screen.getByRole("alert", {
      name: "Hydrus security update required",
    });
    const featureAlert = screen.getByRole("alert", {
      name: compatibilityTitle,
    });
    expect(featureAlert).not.toBe(securityAlert);
    expect(securityAlert.classList.contains("text-destructive")).toBe(true);
    expect(featureAlert.classList.contains("text-destructive")).toBe(
      version < 66,
    );
    expect(
      within(securityAlert).getByRole("link", {
        name: "Read the v692 security notice",
      }),
    ).toBeTruthy();
    expect(
      within(featureAlert).queryByRole("link", {
        name: "Read the v692 security notice",
      }),
    ).toBeNull();
    expect(
      within(featureAlert).getByText(compatibilityMessage, { exact: false }),
    ).toBeTruthy();
    expect(
      within(securityAlert).queryByText(compatibilityMessage, {
        exact: false,
      }),
    ).toBeNull();
    if (version >= 66) {
      expect(
        within(featureAlert).getByText(
          /Creating Hydrus pages from hyAway will not work/,
        ),
      ).toBeTruthy();
      expect(
        within(securityAlert).queryByText(
          /Creating Hydrus pages from hyAway will not work/,
        ),
      ).toBeNull();
    }
    expect(screen.getAllByRole("alert")).toHaveLength(3);
  },
);

test.each([
  {
    apiVersion: 97,
    label: "Closing remote Hydrus pages from hyAway will not work.",
  },
  {
    apiVersion: 93,
    label: "Creating Hydrus pages from hyAway will not work.",
  },
  {
    apiVersion: 87,
    label: "Rating overlays and rating settings will be incomplete.",
  },
  {
    apiVersion: 83,
    label: "Custom rating icons will not load.",
  },
  {
    apiVersion: 80,
    label: "Favourite tags will not load or save.",
  },
  {
    apiVersion: 78,
    label: "Watch history sync and view-count tools will not work.",
  },
  {
    apiVersion: 71,
    label: "The automatic access-key setup can fail.",
  },
  {
    apiVersion: 69,
    label: "Some gallery and search filters will not work correctly.",
  },
  {
    apiVersion: 66,
    label: "Remote Hydrus pages can fail to load.",
  },
])(
  "resolves the feature warning at API $apiVersion",
  async ({ apiVersion, label }) => {
    vi.mocked(getApiVersion).mockResolvedValue({
      hydrus_version: 691,
      version: apiVersion - 1,
    });
    renderCard();

    await screen.findByText("Endpoint is valid!");
    if (apiVersion > 66) {
      expect(screen.getByText(label, { exact: false }).textContent).toMatch(
        /^API <\d+ \/ Hydrus <\d+:/,
      );
    } else {
      expect(
        screen.getByText(/Most of hyAway will not work correctly/),
      ).toBeTruthy();
      expect(screen.queryByText(label, { exact: false })).toBeNull();
    }

    queryClient.setQueryData(["apiVersion"], {
      hydrus_version: 691,
      version: apiVersion,
    });

    await waitFor(() => {
      expect(screen.queryByText(label, { exact: false })).toBeNull();
    });
    if (apiVersion < 96) {
      expect(
        screen.getByRole("link", { name: "Read the v692 security notice" }),
      ).toBeTruthy();
    } else {
      expect(screen.queryByText("Hydrus security update required")).toBeNull();
    }
  },
);

test("keeps security details visible when very old clients omit feature details", async () => {
  vi.mocked(getApiVersion).mockResolvedValue({
    hydrus_version: 583,
    version: 65,
  });
  renderCard();

  await screen.findByText("Hydrus security update required");
  expect(
    screen.getByRole("link", { name: "Read the v692 security notice" }),
  ).toBeTruthy();
  expect(screen.getAllByRole("listitem")).toHaveLength(1);
  expect(screen.queryByText(/Remote Hydrus pages can fail to load/)).toBeNull();
});

test("clears the security warning at API 96 and the remaining feature warning at API 97", async () => {
  vi.mocked(getApiVersion).mockResolvedValue({
    hydrus_version: 675,
    version: 92,
  });
  renderCard();

  await screen.findByText("Hydrus security update required");
  expect(
    screen.getByText(/Creating Hydrus pages from hyAway will not work/),
  ).toBeTruthy();

  queryClient.setQueryData(["apiVersion"], {
    hydrus_version: 692,
    version: 96,
  });

  await waitFor(() => {
    expect(screen.queryByText("Hydrus security update required")).toBeNull();
  });
  expect(screen.getAllByRole("alert")).toHaveLength(2);
  expect(
    screen.queryByText(/Creating Hydrus pages from hyAway will not work/),
  ).toBeNull();
  expect(
    screen.getByText(/Closing remote Hydrus pages from hyAway will not work/),
  ).toBeTruthy();

  queryClient.setQueryData(["apiVersion"], {
    hydrus_version: 696,
    version: 97,
  });

  await waitFor(() => {
    expect(screen.getAllByRole("alert")).toHaveLength(1);
  });
  expect(
    screen.queryByText(/Closing remote Hydrus pages from hyAway will not work/),
  ).toBeNull();
});

test("does not show a version warning before the endpoint responds", () => {
  vi.mocked(getApiVersion).mockReturnValue(new Promise(() => {}));
  renderCard();

  expect(
    screen.getByRole("button", { name: "Checking endpoint…" }),
  ).toBeTruthy();
  expect(screen.queryByText("Hydrus security update required")).toBeNull();
});

test("keeps endpoint errors instead of showing a version warning", async () => {
  vi.mocked(getApiVersion).mockRejectedValue(new Error("Connection refused"));
  renderCard();

  await screen.findByText("Connection refused");
  expect(screen.queryByText("Hydrus security update required")).toBeNull();
  expect(screen.queryByText("Endpoint is valid!")).toBeNull();
});
