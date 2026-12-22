# TanStack Query Patterns

> **Status**: Active pattern used throughout the codebase

## Overview

The project uses TanStack Query for all server state management. Queries are organized in `src/integrations/hydrus-api/queries/` by domain, and the provider is configured in `src/integrations/tanstack-query/`.

**For detailed API and usage examples**, see:

- [TanStack Query Documentation](https://tanstack.com/query/latest/docs/framework/react/overview)
- [Practical React Query](https://tkdodo.eu/blog/practical-react-query) - Recommended best practices

## Provider Configuration

Located in `src/integrations/tanstack-query/root-provider.tsx`:

```tsx
const queryClient = new QueryClient({
  defaultOptions: {
    queries: {
      networkMode: "always",
      refetchOnReconnect: true,
      staleTime: Infinity, // Data doesn't change without user interaction
      retry: shouldRetryQuery,
    },
    mutations: {
      networkMode: "always",
    },
  },
});
```

Queries and mutations use `networkMode: "always"` because Hydrus may remain
reachable over LAN or loopback when the browser reports no internet connection.
Do not gate requests on `navigator.onLine`: send them to Hydrus and let normal
request errors and retries report actual connectivity. Enable `refetchOnReconnect`
explicitly so active stale or failed queries can recover when the network returns.
Mutations are not queued
for background replay.

**Retry logic:**

- 4xx errors → No retry (client errors are non-recoverable; 419 is handled by the Axios interceptor)
- 5xx errors → Retry up to 3 times
- Network failures → Retry up to 3 times

### Development inspectors

The root route loads TanStack Devtools only in development. Its embedded Query
and Router panels mount only while the toolbox is open, using the plugin render
callback's `devtoolsOpen` flag. Closing the toolbox unmounts the panels so hidden
inspectors do not keep processing cache and navigation updates during gestures.

The TanStack Devtools, Query Devtools, and Router Devtools packages are
`devDependencies`. Keep their imports behind the root route's
`import.meta.env.DEV` guard so production builds exclude them and the
production dependency license report does not include their dev-only tree.
Generate that report with `pnpm run licenses` (`pnpm licenses` invokes pnpm's
built-in command). A devtools-named package can still appear if a runtime
dependency requires it, such as TanStack Form's `@tanstack/devtools-event-client`.

## Query Patterns

### Basic Query

```ts
export const useGetClientOptionsQuery = () => {
  const isConfigured = useIsApiConfigured();

  return useQuery({
    queryKey: ["getClientOptions"],
    queryFn: async () => getClientOptions(),
    enabled: isConfigured,
    staleTime: Infinity, // Options don't change often
  });
};
```

**Conventions:**

- Hook name: `use{Action}Query`
- Always check `isConfigured` before enabling
- Use `staleTime: Infinity` for data that doesn't change without user action

### Shared query definitions

`singleFileMetadataOptions(fileId)` in `file-metadata-query-options.ts` uses
`queryOptions` to define the single-file metadata key and fetch function together.
The metadata hook, Review prefetching, and single-file cache reader use this
definition. Its tagged key gives `getQueryData` the fetch function's result type.

The hook supplies connection gating, optional previous-data placeholders, and
ten-second inactive-cache retention. Opening a gallery thumbnail seeds the
canonical single-file cache directly from its full metadata object, without
searching for it again. The seed has the same ten-second inactive retention even
before the viewer mounts. When no direct seed or single-file data exists, the
hook makes a bounded, best-effort lookup in complete, non-invalidated batch or
infinite-gallery metadata, preferring the newest match it checks. Basic-only metadata is not eligible. Existing
single-file data always wins, and a matching gallery file takes precedence over
a previous-file placeholder.

Batch and infinite-gallery readers retain a weakly held page/index hint per
cached data object. Viewer seeding checks up to four nearby entries in both
directions, including across page boundaries, with a shared budget of 64 query,
entry, and page-boundary checks. Without a hint it starts at the beginning.
On a miss it lets the single-file request run instead of searching the full
gallery. Cache query discovery still enumerates the query cache, but reading
candidate data directly avoids rehashing batch keys containing large ID arrays.
This keeps metadata inspection bounded even when previous/next prefetches
interleave or pages are empty. Every hit verifies the file ID; replacing cached
data resets its hint. Direct thumbnail seeding needs no lookup and does not
establish a source position. Exact action readers retain their full ID-search
fallback. No full metadata index or additional retained gallery data is needed;
single-file refresh behavior is unchanged.

Gallery seeds use an update timestamp of zero. The shared definition treats that
timestamp as stale until the single-file request completes, then retains the
normal `staleTime: Infinity` behavior. This lets viewers, adjacent-image prefetch,
Review, and cache-backed actions use the selected file immediately without
suppressing its refresh. Refresh errors still use the query's error state.
Review prefetching continues to supply its thirty-second freshness window.

### Query with Transform

```ts
export const useGetFilesMetadata = (file_ids: Array<number>) => {
  return useQuery({
    queryKey: ["getFilesMetadata", file_ids],
    queryFn: async () => getFileMetadata(file_ids),
    select: (data) =>
      data.metadata.map((meta) => ({
        file_id: meta.file_id,
        width: meta.width,
        height: meta.height,
      })),
    enabled: isConfigured && file_ids.length > 0,
  });
};
```

Use `select` to transform/filter data without affecting cache.

### Infinite Query

For paginated/batched data:

```ts
export const useInfiniteGetFilesMetadata = (file_ids: Array<number>) => {
  const BATCH_SIZE = 128;

  return useInfiniteQuery({
    queryKey: ["infiniteGetFilesMetadata", file_ids, BATCH_SIZE],
    queryFn: async ({ pageParam = 0 }) => {
      const batchFileIds = file_ids.slice(pageParam, pageParam + BATCH_SIZE);
      const response = await getFileMetadata(batchFileIds);
      return {
        metadata: response.metadata,
        nextCursor:
          pageParam + BATCH_SIZE < file_ids.length
            ? pageParam + BATCH_SIZE
            : undefined,
      };
    },
    getNextPageParam: (lastPage) => lastPage.nextCursor,
    initialPageParam: 0,
  });
};
```

Used by `ThumbnailGallery` for infinite scroll.

The production metadata query uses
`getInfiniteFileMetadataQueryKey(fileIds, onlyReturnBasicInformation)` from
`file-metadata-cache.ts`. The key fingerprints every file ID in source order.
Gallery command readers bind that same key and call
`getCachedInfiniteFileMetadata(queryClient, fileId, key)` to read current pages
without fetching or subscribing.

### Derived Query

Build on top of other queries:

Destructure only the query fields a derived hook needs and expose them explicitly.
Spreading a query result or using object rest subscribes to every query property,
causing rerenders for otherwise unused state changes.

```ts
export const useThumbnailDimensions = () => {
  const { data, isFetched } = useGetClientOptionsQuery();

  return useMemo(() => {
    if (!data?.old_options?.thumbnail_dimensions) {
      return { width: 200, height: 200 }; // Default
    }
    // Transform and return
  }, [data, isFetched]);
};
```

## Mutation Patterns

### Basic Mutation

```ts
export const useDeleteFilesMutation = () => {
  const queryClient = useQueryClient();

  return useMutation({
    mutationFn: (options: DeleteFilesOptions) => deleteFiles(options),
    onSuccess: (_data, variables) => {
      // Update cache optimistically
      const fileIds = getFileIdsFromIdentifiers(variables);
      updateFileMetadataFlags(queryClient, fileIds, (meta) => ({
        ...meta,
        is_trashed: true,
      }));
      // Invalidate related queries
      queryClient.invalidateQueries({
        queryKey: ["searchFiles", "recentlyTrashed"],
      });
    },
    mutationKey: ["deleteFiles"],
  });
};
```

**Conventions:**

- Hook name: `use{Action}Mutation`
- Update cache in `onSuccess` for immediate UI feedback
- Invalidate related queries to refetch stale data

### Cache Update Helper

For updating multiple query caches at once:

```ts
const updateFileMetadataFlags = (
  queryClient: QueryClient,
  fileIds: Array<number> | undefined,
  updater: (metadata: FileMetadata) => FileMetadata,
) => {
  // Update single file queries
  // Update batch queries
  // Update infinite queries
};
```

### File mutations and local workflows

Domain mutation hooks expose React Query's `mutate`/`mutateAsync`, pending state,
and error callbacks. Mutation promises must reject on failure; returning a
failure-shaped object from `mutationFn` would mark success.

Management/rating action hooks support menus, controls, and Review. Management uses
explicit setter intent and per-file pending checks. Ratings share value validation
and count arithmetic; adjustments read current local cache data at activation.
Note editors and viewing-stat handlers also read current data where name collisions
or preserving another value require it. Explicit management setters need no reader.

`mutationTargetsFile` matches numeric identifiers in single/batch mutation variables.
Surfaces use `useMutationState`/`useIsMutating` for display and live `isMutating` checks
to guard repeat events before React rerenders. Pending requests stay in the
mutation cache when a popup unmounts.

Completion work that must outlive a popup uses `mutateAsync`, not per-call mutation
callbacks that can disappear with the observer. Scratchpad source hiding and
success navigation follow this rule. Native mutation error callbacks report
ordinary failures; notes show inline errors and notify if the editor is no longer mounted.

Rating optimistic updates use field-scoped rollback without overwriting
unrelated changes. File-tag mutations update cached mappings in `onSuccess`;
pending or failed writes leave cached tags untouched. Unknown tag maps are not
fabricated. Rename is non-atomic:
the saved destination is reflected in cache even if deleting the old name fails.

## Query Key Conventions

| Pattern         | Example                                              |
| --------------- | ---------------------------------------------------- |
| Single resource | `["getSingleFileMetadata", fileId]`                  |
| Collection      | `["getFilesMetadata", fileIds]`                      |
| Search          | `["searchFiles", "recentlyArchived", tags, options]` |
| Infinite        | `["infiniteGetFilesMetadata", fileIds, batchSize]`   |

**Rules:**

- First element: action name
- Include all parameters that affect the result
- Use descriptive strings for search variants

## Stale Time Guidelines

| Data Type      | Stale Time      | Reason                           |
| -------------- | --------------- | -------------------------------- |
| File metadata  | `Infinity`      | Only changes via user action     |
| Client options | `Infinity`      | Rarely changes                   |
| Search results | `30s` (default) | May change from external sources |
| Services list  | `Infinity`      | Static configuration             |

## Query Files

| File                      | Purpose                                     |
| ------------------------- | ------------------------------------------- |
| `queries/manage-files.ts` | File metadata, CRUD mutations               |
| `queries/search.ts`       | File search queries (inbox, archived, etc.) |
| `queries/options.ts`      | Client options, namespace colors            |
| `queries/services.ts`     | Hydrus services                             |
| `queries/access.ts`       | API access verification                     |
| `queries/manage-pages.ts` | Remote page management                      |

## DevTools

DevTools are conditionally loaded in development:

```tsx
// src/integrations/tanstack-query/devtools.tsx
const ReactQueryDevtools = React.lazy(() =>
  import("@tanstack/react-query-devtools").then((mod) => ({
    default: mod.ReactQueryDevtools,
  })),
);
```
