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
      staleTime: Infinity, // Data doesn't change without user interaction
      retry: shouldRetryQuery,
    },
  },
});
```

**Retry logic:**

- 4xx errors → No retry (client errors are non-recoverable; 419 is handled by the Axios interceptor)
- 5xx errors → Retry up to 3 times
- Network failures → Retry up to 3 times

### Development inspectors

The root route loads TanStack Devtools only in development. Its embedded Query
and Router panels mount only while the toolbox is open, using the plugin render
callback's `devtoolsOpen` flag. Closing the toolbox unmounts the panels so hidden
inspectors do not keep processing cache and navigation updates during gestures.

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
ten-second inactive-cache retention. Review prefetching supplies a thirty-second
freshness window. These options belong to their call sites; the shared definition
does not override the query client's `staleTime: Infinity` default.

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
