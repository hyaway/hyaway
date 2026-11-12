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
`file-metadata-cache.ts`, preserving the existing full-ID-order fingerprint key.
Gallery command readers bind that same key and call
`getCachedInfiniteFileMetadata(queryClient, fileId, key)` to read current pages
without fetching or subscribing.

### Derived Query

Build on top of other queries:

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

### Shared operation pending state

`useFileManagementOperations` observes the existing mutation keys exported as
`FILE_MANAGEMENT_MUTATION_KEYS` by `manage-files.ts`. Archive/Unarchive/Trash/
Untrash share a per-file guard across executors using the same query client.
Both numeric single-file identifiers and membership in numeric-ID batches are
matched. Other files and rating mutations do not participate in this guard.
Availability/execution also read the live mutation cache, protecting events
before subscription-driven renders. Mutation completion, not a component's
lifetime, releases pending state on success or failure.

Thumbnail command subscriptions are mounted inside the existing menu portal,
not per closed thumbnail. Closing the menu does not cancel the underlying
mutation or erase the guard; a reopened menu reads the outstanding request.
The same popup lifecycle requires view-stat and scratchpad pending indicators
to read shared mutation state rather than a new observer's initial state.
Completion work that must outlive a popup uses `mutateAsync` and its promise:
per-call `mutate(..., { onSuccess })` callbacks can be lost when that observer
unmounts. Scratchpad feedback and source hiding use this promise-based path.

### Shared note execution

`useFileNoteOperations` observes the existing `FILE_NOTE_MUTATION_KEYS` and checks
the live mutation cache before dispatch. Save/rename/delete share pending
ownership per numeric file ID and note name; a rename includes its source and
destination, and raw multi-note deletes include each requested name. This guard
survives surface unmounts without controller-owned locks. Different notes/files
and other operation families remain independent.

Note operations read live owning-source metadata for validation and name
collisions. UI drafts and feedback remain in the editor: invalid fields and
save errors render inline, while Delete failures and save errors after editor
unmount use shared notifications. Completion results outlive the mutation
observer. Rename saves the destination before deleting the source, publishing
the successful first step to cache even if the second request fails; its
failure message explicitly identifies partial completion rather than claiming
an atomic rename.

### Shared tag execution and rollback

`useFileTagOperations` observes `["updateFileTags"]` mutations and checks the live
mutation cache before dispatch. Pending ownership is per numeric file ID, service
key, and tag, including membership in numeric-ID batches; independent tags remain
editable. The executor reads its owner's current metadata through an explicit
reader and reuses the existing tag mutation rather than duplicating cache updates.
Review forward edits and Undo both use this adapter, retaining batched requests.

Tag mutations optimistically update current storage mappings. Failure rolls back
only affected memberships that still match the attempted write, preserves
unrelated tag edits. Missing tag maps are not optimistically materialized:
explicit writes still dispatch, while other commands continue to observe
unknown prior state until real metadata arrives.
Existing metadata/search invalidations remain in place. Completion
and failure reporting survive the originating surface's unmount; no recovery or
session tracking is added.

### Shared viewing-statistics execution

Viewing-statistics clears use the same operation pattern through
`useFileViewingStatisticsOperations`: live owning-source metadata, an immediate
execution-time guard, and shared result/feedback helpers. Both keys in
`FILE_VIEWING_STATISTICS_MUTATION_KEYS` share one per-file clear guard because the
Hydrus setter writes views and viewtime together. The adapter supplies the live
value to preserve to the existing mutation hooks; it does not fetch another
view's metadata or substitute zero for unknown statistics. Its subscriptions
remain inside the menu portal. This guard is independent of management, ratings,
and automatic watch-history syncing.

### Shared rating execution and rollback

`useFileRatingOperations` observes pending `["setRating"]` mutations with
`useMutationState`. Pending checks match the numeric file ID and rating service,
not the entire mutation family, so independent services/files remain usable.
Execution also checks the live mutation cache before dispatch: a render-time
subscription alone cannot prevent two events arriving before React re-renders.
This coordination works across executor instances using the same query client.

Management and rating executors receive an explicit live metadata reader at their owning
surface. Calls pass a file ID, not a render-time metadata snapshot. The reader
accesses that surface's current query data when availability/execution is
requested; it must not capture an earlier `query.data` value. Viewers and Review
use `getCachedSingleFileMetadata`; gallery menus and filmstrips bind
`getCachedInfiniteFileMetadata` to their own infinite query key without requiring
a single-file query. Other owners can supply a reader for their batch source.
Source selection is explicit,
not inferred from query timestamps or the existence of another view's cache.
This adds no queries, per-thumbnail subscriptions, or age-based refusal rules.

Optimistic rating rollback belongs in `useSetRatingMutation`, not in individual
buttons or Review. It records prior values by file and restores only the failed
service's field across the single/batch/infinite metadata caches. Other service
changes are preserved, and a newer different value is not overwritten. React
Query does not provide automatic rollback without this explicit error handler.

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
