// Copyright 2026 hyAway contributors
// SPDX-License-Identifier: Apache-2.0

import { IconAlertTriangle } from "@tabler/icons-react";
import {
  Alert,
  AlertDescription,
  AlertTitle,
} from "@/components/ui-primitives/alert";
import {
  MIN_CLOSE_PAGE_CLIENT_API_VERSION,
  MIN_CREATE_PAGE_CLIENT_API_VERSION,
} from "@/integrations/hydrus-api/models";

const MANY_FEATURES_BROKEN_CLIENT_API_VERSION = 78;
const MOST_FEATURES_BROKEN_CLIENT_API_VERSION = 66;

const CLIENT_API_COMPATIBILITY_WARNINGS = [
  {
    kind: "security",
    apiVersion: 96,
    hydrusVersion: 692,
    title: "Hydrus security update required",
    label:
      "Your version of Hydrus can be exploited through the Client API. Update to version 692 or newer.",
    link: {
      href: "https://hydrusnetwork.github.io/hydrus/getting_started_installing.html#v691_vuln",
      label: "Read the v692 security notice",
    },
  },
  {
    kind: "feature",
    apiVersion: MIN_CLOSE_PAGE_CLIENT_API_VERSION,
    hydrusVersion: 696,
    label: "Closing remote Hydrus pages from hyAway will not work.",
  },
  {
    kind: "feature",
    apiVersion: MIN_CREATE_PAGE_CLIENT_API_VERSION,
    hydrusVersion: 676,
    label: "Creating Hydrus pages from hyAway will not work.",
  },
  {
    kind: "feature",
    apiVersion: 87,
    hydrusVersion: 657,
    label: "Rating overlays and rating settings will be incomplete.",
  },
  {
    kind: "feature",
    apiVersion: 83,
    hydrusVersion: 649,
    label: "Custom rating icons will not load.",
  },
  {
    kind: "feature",
    apiVersion: 80,
    hydrusVersion: 622,
    label: "Favourite tags will not load or save.",
  },
  {
    kind: "feature",
    apiVersion: MANY_FEATURES_BROKEN_CLIENT_API_VERSION,
    hydrusVersion: 607,
    label: "Watch history sync and view-count tools will not work.",
  },
  {
    kind: "feature",
    apiVersion: 71,
    hydrusVersion: 591,
    label: "The automatic access-key setup can fail.",
  },
  {
    kind: "feature",
    apiVersion: 69,
    hydrusVersion: 588,
    label: "Some gallery and search filters will not work correctly.",
  },
  {
    kind: "feature",
    apiVersion: MOST_FEATURES_BROKEN_CLIENT_API_VERSION,
    hydrusVersion: 584,
    label: "Remote Hydrus pages can fail to load.",
  },
] as const;

type ClientApiWarning = (typeof CLIENT_API_COMPATIBILITY_WARNINGS)[number];
type ClientApiWarningKind = ClientApiWarning["kind"];

function getCompatibilityWarnings(
  apiVersion: number,
  kind: ClientApiWarningKind,
) {
  return CLIENT_API_COMPATIBILITY_WARNINGS.filter(
    (warning) => warning.kind === kind && apiVersion < warning.apiVersion,
  );
}

function getCompatibilityAlertCopy(apiVersion: number) {
  if (apiVersion < MOST_FEATURES_BROKEN_CLIENT_API_VERSION) {
    return {
      title: "Hydrus is too old for most hyAway features",
      message:
        "hyAway uses many Hydrus Client API features that your Hydrus client does not have. Most of hyAway will not work correctly until Hydrus is updated.",
    };
  }

  if (apiVersion < MANY_FEATURES_BROKEN_CLIENT_API_VERSION) {
    return {
      title: "Hydrus is missing many hyAway features",
      message:
        "Your Hydrus client is missing Client API features that hyAway uses for setup, searches, pages, tags, and watch history. Some parts of hyAway will break.",
    };
  }

  return {
    title: "Hydrus is missing some hyAway features",
    message:
      "hyAway uses a lot of newer Hydrus Client API features. Your Hydrus client is older, so these hyAway features are likely to break.",
  };
}

export function HydrusClientApiCompatibilityAlert({
  apiVersion,
  kind,
}: {
  apiVersion: number;
  kind: ClientApiWarningKind;
}) {
  const warnings = getCompatibilityWarnings(apiVersion, kind);
  if (warnings.length === 0) return null;

  const securityWarning = warnings.find(
    (warning) => warning.kind === "security",
  );
  const mostFeaturesWillBreak =
    apiVersion < MOST_FEATURES_BROKEN_CLIENT_API_VERSION;
  const alertCopy = getCompatibilityAlertCopy(apiVersion);
  const title = securityWarning?.title ?? alertCopy.title;

  return (
    <Alert
      aria-label={title}
      variant={
        kind === "security" || mostFeaturesWillBreak ? "destructive" : "default"
      }
    >
      <IconAlertTriangle />
      <AlertTitle>{title}</AlertTitle>
      <AlertDescription>
        {kind === "feature" && <p>{alertCopy.message}</p>}
        {(kind === "security" || !mostFeaturesWillBreak) && (
          <ul className="mt-3 list-disc space-y-1 pl-5">
            {warnings.map((warning) => (
              <ClientApiCompatibilityWarningItem
                key={warning.apiVersion}
                warning={warning}
              />
            ))}
          </ul>
        )}
      </AlertDescription>
    </Alert>
  );
}

function ClientApiCompatibilityWarningItem({
  warning,
}: {
  warning: ClientApiWarning;
}) {
  return (
    <li>
      <b>API &lt;{warning.apiVersion}</b> / Hydrus &lt;
      {warning.hydrusVersion}: {warning.label}
      {warning.kind === "security" && (
        <a
          href={warning.link.href}
          target="_blank"
          rel="noopener noreferrer"
          className="block"
        >
          {warning.link.label}
        </a>
      )}
    </li>
  );
}
