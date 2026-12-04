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

For a bare namespace, use `useNamespaceColor(namespace)` rather than `useTagColor`, which expects a full tag string. Colors are theme-adjusted; missing namespace colors fall back to `"null"`, then the foreground color. An empty namespace uses the `""` color when available.

### `NamespaceSelect`

The shared editable namespace autosuggest is used by quick-action configuration and the search builder's namespace-count filter. It uses Base UI's `Autocomplete` for input/listbox semantics, active-descendant highlighting, keyboard navigation, and popup positioning. Hydrus namespace colors and default namespace sort presets provide suggestions, while typing permits custom values. `getConfiguredNamespaces` normalizes and deduplicates those suggestions, excluding empty/default color keys and full tags.

Custom namespaces appear as a **Use ...** option in a flat list. Typing does not commit; blur or Enter commits the typed value, and selecting a suggestion commits immediately. Arrow keys navigate suggestions and Enter selects the highlighted option. Escape dismisses the list and restores the saved value without committing. Clearing commits an empty namespace instead of restoring the previous value. Trailing colons and pasted full tags are handled automatically using the namespace before the first colon, with whitespace and casing normalized. If suggestions cannot load, the input-linked status reports only the loading error and custom entry remains available.

After a touch selection, the popup's `finalFocus` sends focus to the adjacent
suggestions button, dismissing the mobile keyboard without abandoning focus
on the page. The button's accessible name includes the selected namespace.
The destination is determined from Base UI's item-press event,
not viewport width or global pointer flags. Mouse selections and Enter commits
retain input focus. Tab and outside clicks can leave the control without focus
being taken back. Commits are deduplicated across selection, blur, and dismissal
callbacks.
The list height is capped by both the usual suggestion height and the available
viewport space, so keyboard navigation can scroll highlighted options into view.

The search builder enables `includeUnnamespaced` to offer `unnamespaced`, which uses the `""` color. Quick-action configuration uses the same input without that option. The builder's ordinary text and numeric inputs remain buffered until blur or Enter.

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
Similarity predicate badges shorten reference hashes to the first and last two
characters (`ab…56`), with the full predicate available in the tooltip.
The badge's system-predicate label and color-namespace helpers live together in
`tag-badge.tsx`; `TagBadgeFromString` resolves both before rendering `TagBadge`.
Editable fields and tag actions retain the full hash.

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

Virtual rows are keyed by the full tag string, not their current index. Sorting
and filtering preserve each tag's badge identity and measured size, so color
transitions never animate from the previous tag occupying that position.
The scroll-area root is a shrinkable flex child bounded by the space between
the header and footer. The tag viewport and scrollbar stay inside that area
rather than expanding to the viewport height. The loading skeleton uses the
same bounded scroll layout.

`SearchTagList` keys badges by tag or OR-group content, with an occurrence suffix
for duplicates. Default-query badges use rule IDs, falling back to display-tag
content and occurrence for older saved rules without IDs. Removing or reordering
entries therefore does not recycle another tag's badge.

The gallery wrapper, `ThumbnailGalleryTagsSidebar`, skips tag aggregation and
sorting while its right sidebar is closed, without unregistering the enclosing
portal. On opening it uses `useAfterPaintValue` and the shared sidebar skeleton
to let thumbnails commit before tag preparation. Gallery items, the tags service
key, and sort mode catch up together; pending counts are marked busy, and search
text is retained across closing/reopening.

### Single-file tag preparation

`FileTagsSidebar`, `InlineTagsList`, and `FileTagsSheet` share
`useDeferredFileTags`. It defers a memoized snapshot of metadata, the all known
tags service key, and the file sort preference before aggregating and sorting.
Sort controls and filter inputs remain immediate; tag preparation runs with the
deferred snapshot rather than recalculating during the urgent update.

The hook returns the displayed file ID and a stale flag with the tag items.
Consumers mark pending tag content `aria-busy` and make tags belonging to a
previous file `inert`, so navigation cannot expose actionable tags under the
wrong file identity. The sheet retains its loading/error/retry states.

`FileTagsSidebar` keeps its portal registered but does not mount its metadata
query, tag preparation, or controls while the right sidebar is closed. Visibility
accounts for the desktop sidebar, mobile breakpoint, and explicitly opened
mobile drawer on desktop. On opening and first entry it shows the sidebar
skeleton before preparing content after a paint opportunity in a background
React transition. Navigation keeps old
sidebar content inert until the deferred file ID and tags catch up. This applies
to both file pages and active Review; it does not wait for image loading.

### `TagActionMenu` & Tag Relationships

`TagActionMenu` uses a single shared `DropdownMenuShared` instance per list of
`TagActionTrigger` items, so `TagActionMenuContent` only mounts while a tag's
menu is open.

When the user has `EDIT_FILE_TAGS` permission, `TagRelationshipsSubmenus`
fetches `/add_tags/get_siblings_and_parents` lazily via
`useTagSiblingsAndParentsQuery` on menu open (5-minute `staleTime`, `retry: false`,
aborted on unmount) so menu opening stays synchronous and closed tag lists
trigger no requests. The **Parents** and **Siblings** submenu triggers remain
rendered at fixed height to prevent layout shift (spinner while pending, count
once loaded, disabled when empty). Each related tag opens a nested
`RelatedTagSubmenu` with standard tag actions (`includeRelationships={false}`),
and canonical siblings are marked `ideal`.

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

## File-tag changes

File edits use `useUpdateFileTagsMutation`. Review's tag adapter translates
validated bindings into one native batch, compares current storage mappings
(not display tags), and captures known prior membership for Undo. Unknown tag
metadata permits explicit Add/Remove requests but never fabricates an inverse.
Global favourite-tag preferences and tag-search actions do not edit file mappings.

The mutation updates cached storage mappings after a successful request and owns
error feedback and metadata/search invalidation. Pending or failed requests leave
cached tags untouched.
Unknown tag maps remain unknown until fetched. Review owns advancement and history;
Undo waits for outstanding file-tag requests and checks permission/services before
popping history.

## Thumbnail tag discovery

`FileTagsSheet` reuses `TagsSidebar` for a single thumbnail's tags, including
filtering, the shared file sort preference, keyboard navigation, and tag menus.
It always shows all namespaces. The sheet is mounted only when requested,
uses the single-file metadata cache, and provides loading,
empty, error, and retry states.

The shared thumbnail executor's namespace-search action selects current display
tags from the all known tags service, excluding pending and storage-only tags.
`createOrReuseSearchFromTags` builds a deduplicated AND/OR group combined with the
normal new-search defaults; the current query and file tag mappings are untouched.
`createOrReuseSearchFromTag` delegates to this same builder. AND predicates stay at the
root, OR groups nest only one level, and `ensureSearchQueryIds` supplies the IDs
required by the query builder.
An OR group is created only for multiple distinct tags; a single tag stays a
plain root predicate.
Before creating an entry, both tag-search builders reuse the most recently
modified saved search whose staged query (including defaults), sort, and file
domain match. Rule IDs, rule order, and display names do not affect matching.
Query comparisons share ID-free stable serialization. Unsaved-change detection
preserves rule order; search reuse additionally ignores it.
Reused searches keep their draft, committed state, name, pin, and timestamps.
Tag menus label this action **Search this tag**, since it may reuse an existing entry.
No matching tags means no new search. Discovery actions require search/fetch
permission, not permission to edit file tags.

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
