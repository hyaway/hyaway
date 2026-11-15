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

Item context includes a live metadata reader for viewing-statistics commands,
bound to the model's infinite query key. It accesses current cache pages without
fetching or subscribing and does not close over projected render data. Producer
and reader share `getInfiniteFileMetadataQueryKey` to identify the same cache entry.
Management setters do not depend on this reader.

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

Review target selection stays with the surface: the footer selects the whole
ordered gallery, while a thumbnail selects its suffix with
`getFileIdsFromFileId`. Both pass explicit file IDs and source context to
`useReviewQueueNavigation`, which replaces or appends the queue before opening
Review. Queue deduplication and source tracking remain in the existing store.

### `ThumbnailGalleryItem`

Individual item component (memoized). Renders thumbnail, blurhash placeholder, status badges, and handles hover/focus states.

**Features:**

- Blurhash placeholder while image loads
- Status badges (inbox, trash, video, audio indicators)
- Smart hover scale origin based on position in grid
- Context menu with file actions

The thumbnail context menu groups file-page, original-file, thumbnail, and
download actions in an **Open** submenu at the former file-page
opening action's position. **New review from here** remains top-level when it
is the only review action. When an existing queue also allows **Add to review
from here**, both appear in a **Review** submenu. File-management actions remain
top-level.

The **Ratings** submenu lists service names without current-rating badges. Each
service opens a third-level submenu with the same visual like/dislike, star,
and counter controls as Review. The service list uses the shared cached services
query only while Ratings is open. File ratings come from the gallery's supplied
item metadata; gallery menus never request individual detail metadata. Open
controls follow gallery metadata updates, and unknown ratings are explicitly
unavailable rather than treated as an unrated file. Each service's controls and
mutation subscription mount only while that service's submenu is open. Rating
actions keep the menu open and use `useFileRatingActions` with the owning gallery
metadata reader, so count adjustments read current cache values at activation and
thumbnail overlays update without opening the file viewer. Read-only services
are excluded, and editing requires the Edit file ratings permission.
The controls compose their buttons with menu items for keyboard navigation
without changing their presentation or closing the menu after each edit.
Shared rating buttons retain icon hover feedback without an additional background
fill, both here and in Review.

### Item interaction seam

The main gallery and review filmstrip use
`ThumbnailGalleryItemInteractions` for shared binding, provider, popup, and
focus wiring. Each surface supplies its contextual file link, dimensions,
focus callbacks, and visual content/presentation. The interaction module
composes the lower-level frame roles:

- `ThumbnailGalleryItemFrame` owns the relative group container and semantic
  menu state.
- `ThumbnailGalleryItemPrimaryAction` owns full-card activation, accessible naming,
  positional focus registration, and context-menu trigger composition. It renders
  a real TanStack Router link for **Open file**, or a native menu button for
  **Open context menu**.
- `ThumbnailGalleryItemVisual` is pointer-inert and owns focus rings, menu
  rings, and hover presentation.
- `ThumbnailGalleryItemInteractionLayer` is an empty-capable sibling above the
  primary action. It hosts the configurable bottom-right action buttons without
  intercepting pointers elsewhere or placing buttons inside a link.

The dedicated `thumbnail-interaction-settings-store.ts` owns interaction types,
profiles, defaults, mutations, persistence, and selectors, separately from gallery
layout and appearance. It keeps an `activeProfileId` and a `profiles` record;
each profile has an ID, name, and `bindings.actions` list. Every entry has a stable
`id`, a `trigger` (`primary`, `secondary`, or `button`), and one structured `action`.
Primary click and secondary/right-click are ordinary entries in this list that
can be reassigned but cannot be removed. Added button entries are removable.
All entries use the same action picker and structured action union. Choices
include Open file, Open context menu, Ratings, opening the file page in a new tab,
download, original/thumbnail opening, Archive/Unarchive, Trash/Undelete,
scratchpad, New/Add to review from here, Hide from view, and clearing API
views/viewtime. No action remains available. Defaults are Open file for primary,
Open context menu for secondary, and no added buttons. New and migrated
preferences start on one **Default** profile; profile selection and management UI
are intentionally not exposed yet. Binding edits target the active profile.

These settings apply to full galleries and Review result filmstrips. Assigning
**Browser context menu** (the unassigned action) to secondary leaves native browser right-click behavior unchanged,
equivalent to disabling the previous custom-context-menu option. Secondary can
also open the contextual file viewer directly. Primary-menu activation and
context-menu buttons work independently of the secondary assignment. No action
on primary performs no activation; unassigned button entries render no control.
Open-file buttons remain real contextual links, including when there is no menu.
Primary/secondary context-menu activation and direct context-menu buttons share
one root menu. Button activation anchors to that button; right-click/long-press
retains the pointer anchor. When primary activation
opens the menu, **Open > Open file** preserves the source's contextual viewer
link rather than forcing standalone viewing.

`useThumbnailItemActions` owns the shared handlers and availability used by both
the context menu and configurable bindings. It delegates file operations to
`useFileActions`, preserves source-scoped hiding and review ordering, and clears
one viewing statistic without changing the other. Missing statistics or Edit
file times permission disable the clear actions. Archive/Unarchive and
Trash/Undelete are single adaptive choices. Their labels, icons, and destructive
styling follow the file state; activation reads current owning-gallery metadata
before selecting the underlying explicit operation. Missing state and permanently
deleted files remain unavailable.
Unavailable primary/RMB commands explain the reason without dispatching a
mutation; buttons and overflow items expose disabled states and descriptions.

`useFileActions` owns shared file operations and returns display groups. Its
management runtime provides the adaptive Archive and Trash actions directly;
the thumbnail catalog consumes those actions without making shared file-action
code depend on thumbnail modules. Both menus and configured bindings therefore
retain the same mutation hooks and per-file guards.

The typed `thumbnail-action-definitions.ts` catalog describes action
labels/icons, presentation, and the execution family for commands. Configured
commands request their family when the item provider mounts. The file-action
menu declares its required families and requests them when opened. Popup-only
actions do not carry activation-lifetime metadata: the Ratings service submenu
requests the ratings runtime while its controls are mounted.

Each command definition owns its typed resolver and optional configuration
editor, as well as creation of a default action. `getCommand` delegates to that
definition; shared presentation code does not switch on rating/tag or other
command names. The settings picker uses the same default factory and renders
the definition's editor under Suspense. Parameter editors are loaded only when
selected. A shared normalizer applies availability feedback to resolved actions.

The shared management runtime applies Archive/Trash selectors to rendered
metadata for presentation and current cached metadata at activation, guarding
unavailable state, permissions, and pending requests. There is no paired-action
configuration DSL or separate per-operation binding path. Adding a command in
an existing family requires its action type and definition, not changes to the
shared provider or button/overflow renderer.

`ThumbnailItemActionsProvider` mounts only the execution families required by
configured commands: management, opening/download, scratchpad, viewing
statistics, and Review/source actions. An Archive-only tile subscribes to
management state without mounting statistic clears, scratchpad mutations, or
opening URL hooks. Basic navigation and popup-only configurations mount none
of these families.

The context menu mounts `ThumbnailMenuActionsProvider` inside its popup portal.
It adds missing families while reusing those already mounted by the tile;
closing the popup releases only the menu-owned families. Pending state remains
in the shared mutation cache. `useThumbnailItemActions` assembles presentation
from the mounted families, with guarded `getCommand(type)` lookup instead of
requiring an eagerly populated command record. Configured review actions honor
the same view restrictions as the context menu.

The action union separates unassigned, navigation, popup, and command types
without changing the persisted `{ type }` shape. The catalog's mapped types
require matching behavior definitions for every action. Binding-family
selection reads command definitions; popup runtime mounting is explicit at the
menu or controls that own its lifetime. Popup renderers cover every popup type,
and command lookup accepts only command actions.

The Ratings action opens the existing service/control menus directly from
primary, secondary, button, or overflow activation. Rating controls and their
queries remain lazy. This action opens interactive controls rather than applying
a preset rating or tag operation. The service submenu mounts the ratings
runtime alongside its controls, reusing an existing runtime when one is already
provided. The runtime still executes through `useFileRatingActions` and the
existing React Query rating mutation.

**Rating action** and **Tag action** are parameterized commands, distinct from
the Ratings controls popup. Each binding stores one `operation`: ratings select
a service and explicit value (Like, Dislike, Clear, or numerical value), or a
counter adjustment; tags select a local domain and an Add/Remove storage tag.
The same configuration works for primary/RMB activation, direct buttons, and
overflow. Labels include the operation and selected service/domain.

The command resolver accepts the complete action object, so two buttons in the
same family can retain different values or tags. Incomplete configurations stay
visible but disabled with an explanation. Missing/read-only services, permissions,
invalid rating values, and pending requests also expose their reasons.
Rating commands reuse `useFileRatingActions`; tag commands use
`useFileTagActions` with the owning-gallery reader and existing tag mutation.
Known unchanged tags do not dispatch; unknown storage state is not fabricated
as empty. Tag caches update only after success, and mutation error feedback
survives menu/runtime closure. Gallery actions never fetch individual detail
metadata.

Hover zoom remains independently configurable while thumbnail controls are shown.
The interaction layer stays outside the scaled visual, so its buttons neither
move nor enlarge with the thumbnail. The buttons stay in one row above the
footer strip when present, use 50% opacity at rest, and become fully opaque on hover,
keyboard focus, or while its menu is open. Hover zoom remains guarded by
`pointer-hover`, so touch press never enlarges a tile.

There is no configured-button limit or arbitrary visible-button cap. Capacity
uses the tile's already-calculated, unscaled width: 44 px targets, 4 px gaps, and
4 px edge insets. One through four slots therefore fit at 52, 100, 148, and 196 px;
wider tiles can fit more. If all assigned buttons fit, all are shown. Otherwise,
the final slot becomes an ellipsis overflow trigger and the remaining actions
appear in their configured order in its menu. With one slot, all actions go into
overflow; below 52 px, the row is hidden. Unassigned entries consume no slots.
Settings explain this narrow-thumbnail limitation.

Overflow uses three dots; configured context-menu actions keep their list icon.
Open-file overflow items preserve real contextual links, and context-menu items
open file actions in a lazy submenu. The overflow popup does not execute the
thumbnail's secondary action on right-click. If resizing removes the overflow
trigger, its popup closes, tile menu presentation clears, and focus returns to
the primary target without scrolling.

The same width calculation is used by gallery tiles and variable-width Review
filmstrip tiles. Preferred thumbnail width and minimum-column settings retain
their existing behavior, including shrinking tiles; button fitting neither
changes columns nor adds a measurement observer per thumbnail.

For navigation/menu-only bindings, `ThumbnailGalleryItemContextMenu` keeps
action, mutation, and pending-state hooks inside its popup portal. Closed
thumbnails mount none of these hooks; opening a menu subscribes its content
until the portal unmounts after closing. Configured command bindings mount
their required execution families, which the menu reuses.
Outstanding management requests stay in the shared
query-client mutation cache after a menu closes, so a reopened menu sees the
same per-file busy state.
View-stat clearing and scratchpad busy indicators also use shared mutation
state so they survive reopening. Scratchpad completion feedback and optional
source hiding await the request directly rather than relying on a per-call
mutation observer callback that can disappear when the popup unmounts.

Future quick actions must be placed in the interaction layer as siblings of
the primary action, never as descendants of its link or inside the scaled visual.
Keyboard focus identifies the
current positional navigation target. Future
selection is a separate file-ID-based state and is not implemented by the
frame.

### Hidden-file lifetime

Hide from view stores source-scoped hidden IDs alongside the cached query data.
They apply to that cached result until Show hidden files clears them or a refresh
replaces the result. The `staleTime: Infinity` policy avoids routine freshness-driven
refetches; manually refreshing the source restores files hidden only in that view.

### Viewing-statistics commands

Clear API views and Clear API viewtime use mutation hooks.
The command reads its owning query through item context when the action runs;
it does not depend on a detail-page cache or a remembered tile value. Hydrus
requires both fields, so each request preserves the current other value. Missing
or invalid statistics and missing Edit Times permission are reported rather than
converted to zero. A known-empty Client API statistics entry needs no clear.

Both clear actions observe one per-file pending filter, including before React
rerenders and across menu closure. Archive and other files remain independent.
Mutations update metadata caches, invalidate related queries, and report failures. This
guards local clears only, not background viewing-time sync or other clients.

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
