# Tags System

> **Status**: Active pattern used throughout the codebase

## Overview

The tags system displays and manages hydrus network tags throughout the application. Tags support namespaces (e.g., `creator:artist_name`) and are color-coded based on Hydrus client configuration.

## Key Concepts

### Tag Format

Tags in Hydrus can be either:

- **Simple tags**: `landscape`, `sunset`
- **Namespaced tags**: `creator:artist_name`, `series:show_title`

The colon (`:`) separates namespace from tag value.

### Namespace Colors

Tag colors come from Hydrus client options (`/get_client_options`). The `useNamespaceColors()` hook provides a mapping of namespace → color. Special key `"null"` provides the default color for unnamespaced tags.

## Components

### `TagBadge`

The primary tag display component. Renders a colored badge with namespace prefix.

```tsx
import { TagBadge } from "@/components/tag/tag-badge";

// With explicit namespace
<TagBadge tag="artist_name" namespace="creator" />

// With count (for aggregated views)
<TagBadge tag="landscape" namespace="">
  <TagBadge.Count>42</TagBadge.Count>
</TagBadge>
```

**Props:**

- `tag` - The tag value (without namespace)
- `namespace` - Optional namespace prefix
- `children` - Optional content (typically `TagBadge.Count`)

### `TagBadgeFromString`

Convenience wrapper that parses a raw tag string.

```tsx
import { TagBadgeFromString } from "@/components/tag/tag-badge";

// Automatically parses "creator:artist_name"
<TagBadgeFromString displayTag="creator:artist_name" />;
```

### `InlineTagsList`

Displays all tags for a single file with filtering support.

```tsx
import { InlineTagsList } from "@/components/tag/inline-tags-list";

<InlineTagsList data={fileMetadata} />;
```

**Features:**

- Shows tags from "all known tags" service
- Filter input to search within tags
- Tags sorted: namespaced first, then alphabetically

### `TagsSidebar`

Aggregated tag view for multiple files with virtualized scrolling.

```tsx
import { TagsSidebar } from "@/components/tag/tags-sidebar";

<TagsSidebar items={filesArray} />;
```

**Features:**

- Aggregates tags across all loaded files
- Shows count per tag (how many files have this tag)
- Two sort modes: by count or by namespace
- Virtualized list for performance with many tags
- Uses `useDeferredValue` for responsive filtering

## Utilities

### `parseTag(displayTag)`

Splits a tag string into namespace and tag parts.

```ts
import { parseTag } from "@/lib/tag-utils";

parseTag("creator:artist"); // { namespace: "creator", tag: "artist" }
parseTag("landscape"); // { namespace: "", tag: "landscape" }
```

### `compareTags(a, b)` / `compareTagStrings(a, b)`

Sort comparison functions. Namespaced tags come first, then sorted by namespace, then by tag name.

```ts
import { compareTagStrings } from "@/lib/tag-utils";

tags.sort(compareTagStrings);
```

## Data Flow

```
Hydrus API (/get_file_metadata)
    │
    ▼
FileMetadata.tags[serviceId].display_tags[TagStatus.CURRENT]
    │
    ▼
parseTag() → { namespace, tag }
    │
    ▼
useNamespaceColors() → color from client options
    │
    ▼
TagBadge renders with --badge-overlay CSS variable
```

## Shared file-tag operations

[`file-tag-operations.ts`](../../../src/lib/file-tag-operations.ts) defines explicit
`add` and `remove` requests containing a service key and tag. These affect a
file's **current storage mappings**, not its display tags or the global list
of favourite tags. Only local tag services are supported; repository petitions
and pending-tag workflows are not introduced.

[`useFileTagOperations`](../../../src/hooks/use-file-tag-operations.ts) binds a
live metadata reader at the owning surface, matching management and ratings:

```ts
const tags = useFileTagOperations(getCachedSingleFileMetadata);
tags.execute({ type: "add", serviceKey: "local", tag: "reviewed" }, 42);
```

Availability and execution read current source data at call time, not a
render-time snapshot. The executor checks file identity, nonempty tag/service,
Edit Tags permission, service loading/failure/type, and pending edits to the same
file/service/tag. Other tags, services, files, and operation families remain
independent. Pending checks include numeric-ID batch requests and survive
executor unmounts without a controller-owned lock.

Known matching membership returns `unchanged`. Missing tag metadata permits an
explicit best-effort write, but its prior membership remains unknown; a known
tag map missing the selected service means known-empty mappings. Execution
returns changed operations with their prior membership plus a completion result.
Refusals and request failures use shared feedback.

`executeBatch` and `getBatchAvailability` preserve Review's existing single
request for multiple tag edits. Batches filter unchanged edits and validate all
requested operations before dispatch; duplicate service/tag targets are refused
rather than relying on ambiguous ordering. The batch is not promised atomic.

Review translates saved bindings to operations and records inverses only for
dispatched edits with known prior membership. Animation, advancement, and history
remain Review-owned and immediate. Undo translates stored tag actions to explicit
inverses and preflights their availability before reversing the file action or
popping history. Unavailable/pending tag inverses preserve history for a later
manual Undo; dispatched failures notify without a recovery controller or retry
session. Unknown forward tag state never creates a fabricated inverse.

The existing tag mutation retains optimistic storage-cache updates and query
invalidation. Failed writes roll back affected mappings only while they still
match the attempted value, preserving unrelated tag changes. Unknown tag maps
are left unknown until metadata is fetched, rather than optimistically creating
a partial map that could fabricate prior state for another action.
This is local best-effort rollback, not a
cross-client transaction or universal Undo.

## Settings

Tag sort mode is stored in `stores/tags-settings-store.ts`:

- `sortMode`: `"count"` | `"namespace"`

## Related Files

| File                                             | Purpose                       |
| ------------------------------------------------ | ----------------------------- |
| `src/components/tag/tag-badge.tsx`               | Core badge component          |
| `src/components/tag/inline-tags-list.tsx`        | Single-file tag list          |
| `src/components/tag/tags-sidebar.tsx`            | Multi-file aggregated sidebar |
| `src/lib/tag-utils.ts`                           | Parsing and sorting utilities |
| `src/integrations/hydrus-api/queries/options.ts` | `useNamespaceColors()` hook   |
