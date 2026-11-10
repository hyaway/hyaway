# Thumbnail Gallery

> **Status**: Active pattern used throughout the codebase

## Overview

The thumbnail gallery displays file thumbnails in a responsive masonry grid with virtualization, infinite scroll, and keyboard navigation. It's used across multiple pages (inbox, recent, search results, etc.).

## Key Features

- **Masonry layout** - Variable-height items in columns
- **Window virtualization** - Only renders visible items (TanStack Virtual)
- **Infinite scroll** - Fetches more items as you scroll
- **Keyboard navigation** - Arrow keys navigate the grid logically
- **Hover zoom** - Fine-pointer hover scales cards with smart origin positioning
- **Context menu** - Right-click for file actions
- **Scroll restoration** - Returns to previous position on back navigation

## Components

### `ThumbnailGallery`

The viewport consumes a `ThumbnailGalleryModel` and handles loading, errors,
virtualization, and rendering. Routes create the model from their source file
IDs and keep route-specific links outside the runtime.

```tsx
import { ThumbnailGalleryRoot } from "@/components/thumbnail-gallery/thumbnail-gallery-context";
import { ThumbnailGalleryFloatingFooter } from "@/components/thumbnail-gallery/thumbnail-gallery-floating-footer";
import { ThumbnailGallery } from "@/components/thumbnail-gallery/thumbnail-gallery";
import { useThumbnailGalleryModel } from "@/components/thumbnail-gallery/use-thumbnail-gallery-model";

const gallery = useThumbnailGalleryModel({ fileIds });

<ThumbnailGalleryRoot model={gallery}>
  <ThumbnailGallery
    model={gallery}
    getFileLink={(fileId) => ({
      to: "/file/$fileId",
      params: { fileId: String(fileId) },
    })}
  />
  <ThumbnailGalleryFloatingFooter model={gallery} />
</ThumbnailGalleryRoot>;
```

**Props:**

- `model` - Shared gallery state, actions, and metadata integration
- `getFileLink` - Optional custom link builder for contextual navigation
- `preserveCurrentScroll` - Preserve the current window position on remount
- `aria-label` - Accessible gallery label

### `useThumbnailGalleryModel`

The route-facing runtime composes metadata loading, hidden-file projection,
sorting, review ordering, and standard gallery actions behind one interface:

- `state` contains source, hidden, and visible file IDs, the hidden-file label,
  and the projected gallery view.
- `actions` contains the load-all-metadata action and the optional
  show-hidden-files action.
- `meta` contains the metadata query, load-all state, and review source needed
  by gallery internals.

Routes retain ownership of the source query, heading and count presentation,
empty and error wording, refetch behavior, contextual link builder, and
route-specific footer actions. The runtime does not infer source behavior from
the URL.

### `ThumbnailGalleryRoot`

The root derives item and review context from the model. It also accepts the
genuinely variable presentation inputs `infoMode` and
`localHistoryEntries`. Accessing gallery context outside a root throws instead
of silently falling back to unrelated defaults.

Item context includes a live management metadata reader bound once to the
model's infinite query key. Commands pass only an operation and file ID; the
reader accesses current query-cache pages at activation rather than closing over
the projected items. It does not subscribe or fetch, and needs no detail-page
cache. The query producer and reader share `getInfiniteFileMetadataQueryKey`
so query identity cannot drift.

The review filmstrip is not a route-facing gallery runtime. It uses the
lower-level item context adapter for the shared item frame while retaining its
own horizontal metadata and virtualization behavior. It supplies its own live
infinite-query reader to that adapter.

Completed Review groups also expose a full gallery at
`/review/results/$direction`. This route uses `useThumbnailGalleryModel`,
`ThumbnailGalleryRoot`, `ThumbnailGallery`, the display-settings popover, and
the review-enabled gallery footer. Its source IDs come from the completed session's
Review history, and its links preserve direction-group file-viewer navigation.
It creates neither a saved search nor a Hydrus page. The footer's **Review**
action can start a fresh review from that group's files, such as skipped items,
using the standard gallery review ordering and replacing the old result session.

### Gallery footer

`ThumbnailGalleryFloatingFooter` combines review actions, model-owned standard
actions, and route-provided actions. Routes explicitly place their actions
before or after the standard action slot so existing footer and overflow order
is preserved.

`ThumbnailGalleryStandardFloatingFooter` uses the same model-owned action slot
without adding review actions. It preserves pages whose footer intentionally
did not previously expose review controls.

### `ThumbnailGalleryItem`

Individual item component (memoized). Renders thumbnail, blurhash placeholder, status badges, and handles hover/focus states.

**Features:**

- Blurhash placeholder while image loads
- Status badges (inbox, trash, video, audio indicators)
- Smart hover scale origin based on position in grid
- Context menu with file actions

### Item interaction seam

The main gallery and review filmstrip compose the same item frame. The frame
keeps four interaction roles separate:

- `ThumbnailGalleryItemFrame` owns the relative group container and semantic
  menu state.
- `ThumbnailGalleryItemPrimaryLink` is the full-card TanStack Router link. It
  owns browse-mode activation, accessible naming, positional focus
  registration, and optional context-menu trigger composition.
- `ThumbnailGalleryItemVisual` is pointer-inert and owns focus rings, menu
  rings, and hover presentation.
- `ThumbnailGalleryItemInteractionLayer` is an empty-capable sibling above the
  primary link. It reserves a location for future controls without adding
  layout, pointer interception, or visible actions today.

Browse mode remains the only implemented mode: primary click or tap and Enter
follow the real link, while secondary click, Context Menu, and Shift+F10 open
the context menu. Hover zoom is guarded by the `pointer-hover` capability
variant, so touch press does not enlarge a tile.

`ThumbnailGalleryItemContextMenu` keeps action, mutation, and pending-state hooks
inside its existing popup portal. Closed thumbnails mount none of these hooks;
opening a menu subscribes only its content. Portal-driven closing and exit
lifecycle remain unchanged. Outstanding management requests stay in the shared
query-client mutation cache after a menu closes, so a reopened menu sees the
same per-file busy state rather than creating an independent lock.
View-stat clearing and scratchpad busy indicators also use shared mutation
state so they survive reopening. Scratchpad completion feedback and optional
source hiding await the request directly rather than relying on a per-call
mutation observer callback that can disappear when the popup unmounts.

Future quick actions must be placed in the interaction layer as siblings of
the link, never as descendants of it. Keyboard focus identifies the current
positional navigation target; link activation opens that target. Future
selection is a separate file-ID-based state and is not implemented by the
frame.

### Viewing-statistics commands

Clear API views and Clear API viewtime use
[`useFileViewingStatisticsOperations`](../../../src/hooks/use-file-viewing-statistics-operations.ts),
not menu-owned mutation logic. Like management and ratings, the executor binds
the owning gallery's live metadata reader; calls pass only explicit intent
(`clearViews` or `clearViewtime`) and file ID. Labels and `infoMode` visibility
remain in the menu.

The pure rules in
[`file-viewing-statistics-operations.ts`](../../../src/lib/file-viewing-statistics-operations.ts)
check Edit Times permission, valid numeric values, and known Client API viewing
statistics. Missing metadata is unavailable rather than an invented zero;
a known statistics list without a Client API entry is already clear. Clearing
an already-zero value is unchanged. Unavailable items retain an explicit reason.

Hydrus requires both views and viewtime in its setter, so each request preserves
the other value from the live source. Both clear operations share a per-file
pending guard across executors and popup lifetimes, including events before
React re-renders. For example, Clear viewtime after a successful Clear views
preserves the new zero view count, not the old menu snapshot. Different files,
Archive, and ratings remain independent. Existing cache updates and search
invalidations are reused; refusals and request failures use shared feedback.

The guard coordinates local clear commands only. It adds no fetching, queues,
recovery state, or atomicity against background viewtime syncing or other clients.

### `ThumbnailGallerySkeleton`

Loading placeholder using CSS columns masonry.

## Hooks

### `useGalleryResponsiveLanes`

Calculates grid dimensions based on container width using gallery settings.

```ts
const { width, lanes } = useGalleryResponsiveLanes(
  containerRef,
  defaultWidth,
  itemCount,
);
```

**Returns:**

- `width` - Calculated item width in pixels
- `lanes` - Number of columns

**Respects settings:**

- `maxLanes` - Maximum columns allowed
- `expandImages` - Whether to stretch thumbnails to fill columns

### `useMasonryNavigation`

Keyboard navigation for masonry grids. Handles arrow keys intelligently for variable-height layouts.

```ts
const { setLinkRef, handleKeyDown, handleItemFocus, getTabIndex } =
  useMasonryNavigation({
    lanes,
    totalItems,
    virtualItems,
    scrollToIndex,
  });
```

The hook is intentionally positional: it knows the total item count and the
current virtual window, but not file IDs or item data. Navigation and roving
focus use virtual indices, so normal work is bounded by the rendered window.
When a collection shrinks, focus remains at the same projected position or
clamps to the final item. Any policy that preserves a particular file across
sorting or filtering belongs in a gallery-level interaction module.

### Interaction commands

Keyboard bindings resolve to stable command identifiers before the masonry
geometry chooses a target. Keyboard handling is scoped to the focused grid.

| Command           | Default binding         | Behavior                                                 |
| ----------------- | ----------------------- | -------------------------------------------------------- |
| `focusLeft`       | Left Arrow              | Follow the current horizontal navigation line left       |
| `focusRight`      | Right Arrow             | Follow the current horizontal navigation line right      |
| `focusUp`         | Up Arrow                | Move to the previous item in the current lane            |
| `focusDown`       | Down Arrow              | Move to the next item in the current lane                |
| `focusFirst`      | Home                    | Move to the first item                                   |
| `focusLast`       | End                     | Move to the last item                                    |
| `focusPageUp`     | Page Up                 | Scroll up and focus the topmost unobstructed lane item   |
| `focusPageDown`   | Page Down               | Scroll down and focus the topmost unobstructed lane item |
| `openFocused`     | Enter                   | Use the focused link's native primary activation         |
| `openContextMenu` | Context Menu, Shift+F10 | Use the context-menu trigger's native keyboard behavior  |

The first horizontal movement establishes a line through the current
thumbnail's vertical center. Further Left and Right commands retain that line,
including direction changes. In each adjacent lane, navigation first prefers a
thumbnail whose central region intersects the line. The central region excludes
up to 12 pixels or 25% of the thumbnail height, whichever is smaller, from each
edge. This prevents a shallow edge intersection from overriding a more visually
aligned thumbnail. Center distance ranks candidates when none or multiple
candidates meaningfully intersect the line.

Up, Down, Page Up, Page Down, Home, End, external focus movement, lane-count
changes, and changes to the currently focused thumbnail's measured geometry
reset the line. Plain scrolling does not reset it because the line uses layout
coordinates rather than viewport coordinates. Page Up and Page Down preserve
the browser's native page movement, then focus the topmost thumbnail in the
previously focused lane whose top edge and focus ring are unobstructed. Focus
targets use the responsive header height as their scroll margin, plus enough
clearance for the keyboard focus ring.

The grid temporarily receives DOM focus whenever the active thumbnail is
evicted or a navigation command targets an unmounted item. For an evicted
thumbnail, the next arrow command is consumed, the virtualizer scrolls the
logical source back into range, and the hook replays the command as soon as the
restored virtual geometry is available. For direct virtual navigation such as
Home or End, the grid retains focus while the destination mounts. The
destination then receives focus and is revealed immediately. Deferred focus
survives any follow-up virtualizer correction that briefly evicts and remounts
that destination. Additional arrow repeats are ignored while restoration is
pending. Focusing something else cancels deferred focus and the pending
command.
Hook-driven focus uses an explicit keyboard-focus marker so the destination
retains the same visible ring even when the browser does not apply
`:focus-visible` to programmatic focus.

Primary link activation, context-menu activation, keyboard focus, and future
selection are distinct concepts. The command resolver identifies native
activation commands without taking those events over from the link or
context-menu trigger.

Selection and customizable command bindings are future work. Selection must
use durable file IDs outside the positional navigation module, and future
binding settings should replace the binding table without changing masonry
geometry.

## Data Flow

```
route source query → fileIds
    │
    ▼
useThumbnailGalleryModel()
    ├─► metadata query
    ├─► hidden-file projection
    ├─► visible/sorted gallery view
    └─► standard footer actions
    │
    ▼
ThumbnailGalleryRoot
    │
    ▼
ThumbnailGallery viewport
    ├─► useGalleryResponsiveLanes() → { width, lanes }
    └─► useWindowVirtualizer() → virtual items
    │
    ▼
ThumbnailGalleryItem × N (only visible items)
    │
    ├─► TagsSidebar (aggregated tags from loaded items)
    └─► Badge (scroll position indicator)
```

## Settings

Stored in `stores/gallery-settings-store.ts` (plus linked viewer background in `stores/file-viewer-settings-store.ts`):

| Setting                 | Type                                         | Description                                     |
| ----------------------- | -------------------------------------------- | ----------------------------------------------- |
| `minLanes` / `maxLanes` | number                                       | Column range                                    |
| `expandImages`          | boolean                                      | Stretch thumbnails to fill columns              |
| `showScrollBadge`       | boolean                                      | Show scroll position badge                      |
| `enableContextMenu`     | boolean                                      | Enable right-click context menu                 |
| `enableHoverZoom`       | boolean                                      | Enable hover zoom                               |
| `baseWidthMode`         | `"service"` \| `"custom"`                    | Use Hydrus thumbnail size or a custom size      |
| `customBaseWidth`       | number                                       | Custom thumbnail base width in px               |
| `horizontalGap`         | number                                       | Horizontal gap between items in px              |
| `verticalGap`           | number                                       | Vertical gap between items in px                |
| `reflowDuration`        | number                                       | Reflow animation duration (ms)                  |
| `entryDuration`         | number                                       | Entry animation duration (ms)                   |
| `hoverZoomDuration`     | number                                       | Hover zoom animation duration (ms)              |
| `imageBackground`       | `"solid"` \| `"checkerboard"` \| `"average"` | Background for images                           |
| `linkImageBackground`   | boolean                                      | When enabled, gallery background follows viewer |

See [Settings Architecture](../settings-architecture.md) for the settings UI pattern.

## Performance Optimizations

- **Optimized render sizing** - Gallery images and incoming file-viewer cards share the screen-fit dimension calculation in [optimize-image-settings.ts](../../../src/lib/optimize-image-settings.ts), preserving aspect ratio within physical screen bounds without upscaling.
- **Bitmap-aware eligibility** - Gallery Optimized mode uses encoded size above its configured threshold or estimated decoded RGBA size strictly above 32 MiB. Explicit Thumbnail/Original selections and animated-image behavior are unchanged. File-page/Review previews use the separate resize/initial-quality preferences in the existing viewer store; gallery settings do not control them. The 16-512 MiB detail ladder is selected on demand by active viewers, not prefetched.
- **Window virtualization** - Only DOM nodes for visible items
- **useDeferredValue** - Old grid stays visible while new items load
- **Height caching** - Item heights cached, invalidated on width change
- **Incremental namespace sort** - Appended metadata batches are sorted and merged into the existing namespace-sorted prefix instead of re-sorting every loaded item
- **Memoized items** - `ThumbnailGalleryItem` is wrapped in `memo()`
- **Scroll restoration** - Uses `useScrollRestoration` hook
- **CSS variables for animation settings** - Duration settings are read once at gallery root and passed to children via CSS custom properties, avoiding re-renders of all items when settings change

### Incremental Namespace Sort

Namespace sorting keeps a cached sorted prefix while metadata pages append. When another metadata page arrives, the gallery builds namespace sort keys only for the appended batch, sorts that batch, and merges it into the existing sorted entries.

This changes append-page work from a full re-sort of `existing + appended` to sorting the appended batch plus a linear merge. It falls back to a full sort when the loaded item list is not a pure append, when namespace sort settings change, when the all-tags service changes, or when existing metadata object identities change.

Equal namespace sort keys keep source order, matching the previous stable full-sort behavior.

### CSS Variables

Animation durations are set as CSS custom properties at the gallery root to prevent child re-renders:

```tsx
// In thumbnail-gallery.tsx
const galleryStyle = {
  "--gallery-reflow-duration": `${reflowDuration}ms`,
  "--gallery-entry-duration": `${entryDuration}ms`,
  "--gallery-hover-zoom-duration": `${hoverZoomDuration}ms`,
};
```

Children consume these via Tailwind classes:

```tsx
// In thumbnail-gallery-item.tsx
className = "duration-(--gallery-hover-zoom-duration)";

// In thumbnail-gallery-item-image.tsx
className = "duration-(--gallery-entry-duration)";
```

See [CSS Patterns](../ui/css-patterns.md) for the full pattern documentation.

## Related Files

| File                                                                              | Purpose                                 |
| --------------------------------------------------------------------------------- | --------------------------------------- |
| `src/components/thumbnail-gallery/thumbnail-gallery.tsx`                          | Main component with virtualization      |
| `src/components/thumbnail-gallery/use-thumbnail-gallery-model.ts`                 | Route-facing gallery runtime            |
| `src/components/thumbnail-gallery/thumbnail-gallery-context.tsx`                  | Model-backed item and review context    |
| `src/components/thumbnail-gallery/thumbnail-gallery-floating-footer.tsx`          | Standard and review footer composition  |
| `src/components/thumbnail-gallery/thumbnail-gallery-item.tsx`                     | Individual item with hover/context menu |
| `src/components/thumbnail-gallery/thumbnail-gallery-item-frame.tsx`               | Shared item interaction layers          |
| `src/components/thumbnail-gallery/thumbnail-gallery-skeleton.tsx`                 | Loading state                           |
| `src/components/thumbnail-gallery/thumbnail-gallery-display-settings-popover.tsx` | Inline settings                         |
| `src/hooks/use-responsive-lanes.ts`                                               | Lane dimension calculation              |
| `src/hooks/use-masonry-navigation.ts`                                             | Keyboard navigation                     |
| `src/hooks/use-scroll-restoration.ts`                                             | Position persistence                    |
