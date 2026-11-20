// Copyright 2026 hyAway contributors
// SPDX-License-Identifier: Apache-2.0

import { Outlet, createFileRoute } from "@tanstack/react-router";
import { useEffect } from "react";
import {
  getSearchDisplayName,
  useSearchQueriesActions,
} from "@/stores/search-queries-store";

export const Route = createFileRoute("/_auth/(search)/search/$searchId")({
  component: SearchLayout,
  beforeLoad: ({ params }) => ({
    getTitle: () => getSearchDisplayName(params.searchId),
  }),
});

function SearchLayout() {
  const { searchId } = Route.useParams();
  const { markSearchOpened } = useSearchQueriesActions();
  useEffect(() => {
    markSearchOpened(searchId);
  }, [searchId, markSearchOpened]);
  return <Outlet />;
}
