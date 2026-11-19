// Copyright 2026 hyAway contributors
// SPDX-License-Identifier: Apache-2.0

import { ReactQueryDevtoolsPanel } from "@tanstack/react-query-devtools";
import type { TanStackDevtoolsReactPlugin } from "@tanstack/react-devtools";

export default {
  name: "Tanstack Query",
  render: (_element, { devtoolsOpen }) => (
    <>{devtoolsOpen && <ReactQueryDevtoolsPanel />}</>
  ),
} satisfies TanStackDevtoolsReactPlugin;
