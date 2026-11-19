// Copyright 2026 hyAway contributors
// SPDX-License-Identifier: Apache-2.0

import { useQuery } from "@tanstack/react-query";
import { useMemo } from "react";
import { getServices } from "../api-client";
import { useIsApiConfigured } from "../hydrus-config-store";
import { ServiceType } from "../models";
import type { LocalTagServiceInfo } from "../models";

export const useGetServicesQuery = (enabled = true) => {
  const isConfigured = useIsApiConfigured();

  return useQuery({
    queryKey: ["getServices"],
    queryFn: async () => {
      return getServices();
    },
    enabled: isConfigured && enabled,
  });
};

export const useAllKnownTagsServiceQuery = () => {
  const { data, isPending, isError, refetch } = useGetServicesQuery();
  const allKnownTagsService = data
    ? Object.entries(data.services).find(
        ([, service]) => service.type === ServiceType.ALL_KNOWN_TAGS,
      )?.[0]
    : undefined;

  return { data: allKnownTagsService, isPending, isError, refetch };
};

export type LocalTagServiceEntry = [string, LocalTagServiceInfo];

export const useLocalTagServices = (enabled = true) => {
  const { data, isLoading, isFetched, isError, refetch } =
    useGetServicesQuery(enabled);

  const entries = useMemo(
    () =>
      data
        ? Object.entries(data.services).filter(
            (entry): entry is LocalTagServiceEntry =>
              entry[1].type === ServiceType.LOCAL_TAG_DOMAIN,
          )
        : [],
    [data],
  );

  const localTagServicesByKey = useMemo(() => new Map(entries), [entries]);

  return {
    isLoading,
    isFetched,
    isError,
    refetch,
    localTagServices: entries,
    localTagServicesByKey,
  };
};
