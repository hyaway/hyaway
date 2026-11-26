# Thumbnail Gallery

> **Status**: Active pattern used throughout the codebase

## Overview

The thumbnail gallery displays file thumbnails in a responsive masonry grid with virtualization, infinite scroll, and keyboard navigation. It's used across multiple pages (inbox, recent, search results, etc.).

## Key Features

- **Masonry layout** - Variable-height items in columns
- **Window virtualization** - Only renders visible items (TanStack Virtual)
- **Infinite scroll** - Fetches more items as you scroll
- **Keyboard navigation** - Arrow keys navigate the grid logically
- **Hover zoom** - Fine-pointer hover subtly zooms images within fixed-size cards
- **Context menu** - Right-click for file actions
- **Scroll restoration** - Returns to previous position on back navigation

The aggregated tags sidebar keeps its portal registered while closed but
unmounts service subscriptions, tag aggregation, sorting, and tag controls.
Opening it shows the shared sidebar skeleton before preparing tags after a paint
opportunity in a background React transition. The metadata items, tags service,
and sort mode form one deferred snapshot; superseded snapshots are canceled
before preparation, and pending counts are marked busy. Search remains immediate
and its text survives closing/reopening. Desktop, mobile, and explicitly opened
desktop drawers use the same visibility rules as the single-file tags sidebar.
This changes scheduling, not which loaded files contribute to tag counts.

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

Lane selection uses the page's content width, without adding an extra gap.
Only the inner positioning container extends one horizontal gap beyond that
width; expanded tiles reserve gaps between columns, not after the last column.
This removes the trailing gap without changing lane counts or breakpoints.
The loading skeleton uses CSS column gaps, which do not add a trailing gap.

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
Virtual tiles use file-ID keys so reordering or removing files preserves each
remaining file's tile identity and keeps local interaction state with that file.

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
ordered gallery, while a thumbnail's review command selects that file and every
file after it in gallery order. Both pass explicit file IDs and source context to
`useReviewQueueNavigation`, which replaces or appends the queue before opening
Review. Queue deduplication and source tracking remain in the existing store.

### `ThumbnailGalleryItem`

Individual item component (memoized). Renders thumbnail, blurhash placeholder, status badges, and handles hover/focus states.

Opening a gallery thumbnail hands its full metadata object directly to the
canonical single-file cache, unless single-file data already exists. The primary
link, secondary open action, quick-action links, and context-menu open link use
the same `FileOpenAction`: router link-component props with an optional synchronous,
event-independent `onClick` callback, carried together as `fileLink` rather than
as a separate Open prop. Links spread these props directly; secondary Open
invokes the callback before programmatic navigation without a fabricated event.
`useFileOpenActionBuilder` accepts the default or contextual destination builder
and returns a builder taking the full metadata object. It attaches cache
preparation, leaving the thumbnail responsible only for `buildFileLink(item)`.
Preparation runs only on activation and before programmatic navigation.
No cache search or metadata index is needed for this first file. The viewer can
select its image immediately while refreshing metadata. Later navigation makes
only a bounded nearby file-ID lookup; without a usable locality hint it fetches
instead of scanning the full gallery. Direct thumbnail seeding does not search
for or retain the item's source position.

**Features:**

- Blurhash placeholder while image loads
- Status badges (inbox, trash, video, audio indicators)
- Subtle image-only hover zoom, matching review filmstrip cards
- Context menu with file actions

Review filmstrip footers use fixed, readable 12 px text and icons instead of
shrinking text on narrow cards. Details are clipped or truncated only when they
run out of space, without widening the image. Gallery footers retain
their responsive sizing.

The thumbnail context menu groups file-page, original-file, thumbnail, and
download actions in an **Open** submenu at the former file-page
opening action's position. **New review from here** remains top-level when it
is the only review action. When an existing queue also allows **Add to review
from here**, both appear in a **Review** submenu. File-management actions remain
top-level.

The **Ratings** submenu lists service names without current-rating badges. Each
service opens a third-level submenu with the same visual like/dislike, star,
and counter controls as Review. The service list uses the shared cached services
query when Ratings is open, or earlier when a configured rating/tag command
needs it. File ratings come from the gallery's supplied item metadata; gallery
menus never request individual detail metadata. Open controls follow gallery
metadata updates, and unknown ratings are explicitly unavailable rather than
treated as an unrated file. Each service's controls mount only while its
submenu is open. Rating actions keep the menu open and use the surface's shared
`useFileRatingActions` with the owning gallery metadata reader, so count
adjustments read current cache values at activation and thumbnail overlays
update without opening the file viewer. Read-only services are excluded, and
editing requires the Edit file ratings permission.
The controls compose their buttons with menu items for keyboard navigation
without changing their presentation or closing the menu after each edit.
Shared rating buttons retain icon hover feedback without an additional background
fill, both here and in Review.

### Item interaction seam

The main gallery and review filmstrip use the gallery and filmstrip variants in
`thumbnail-gallery-item-interactions.tsx` for shared popup and focus wiring.
Each surface supplies its contextual file link, dimensions, focus callbacks, and
visual content/presentation. The interaction module composes the lower-level
frame roles:

- `ThumbnailGalleryItemFrame` owns the relative group container and semantic
  menu state.
- `ThumbnailGalleryItemPrimaryAction` owns full-card activation, accessible naming,
  positional focus registration, and context-menu trigger composition. It renders
  a real TanStack Router link for **Open details**, or a native menu button for
  **Open context menu**.
- `ThumbnailGalleryItemVisual` is pointer-inert and owns focus rings, menu
  rings, and hover presentation.
- `ThumbnailGalleryItemInteractionLayer` is an empty-capable sibling above the
  primary action. It hosts the configurable bottom-right action buttons without
  intercepting pointers elsewhere or placing buttons inside a link.

The dedicated `thumbnail-interaction-settings-store.ts` owns thumbnail click
bindings, independently of gallery appearance and shared quick actions. It keeps
an `activeProfileId` and `profiles` record; each profile has an ID, name, and
`primary` and `secondary` bindings. The shared `quick-actions-store.ts` owns the
ordered button list in its own profile, independently of click profiles. Button entries have stable
IDs and can be removed. Quick actions appear both as thumbnail
buttons and first in the context menu. One or two actions appear directly;
more than two are grouped together in a **Quick actions** submenu. They include
Open details, opening the file
page in a new tab, download, original/thumbnail opening, Archive/Unarchive,
Trash/Undelete, scratchpad, Hide from view, and
configured rating/tag operations. Open context menu, Open quick actions, the
interactive Ratings panel, and API view/viewtime clearing are not quick actions.
Primary and secondary click bindings can open the full context menu or only
the configured quick actions; their choices also include command actions and
no action. The quick-actions-only menu uses the same context-menu triggers and
items, keeps all assigned actions in one list, and remains available when
thumbnail controls are hidden. An empty list shows **No quick actions configured**.
Defaults are Open details for primary, Open context
menu for secondary, and no added quick actions. New preferences start on one
**Default** click-binding profile; profile selection and management UI are
intentionally not exposed yet. Binding edits target the active profile. The
shared quick-action list is editable in its own settings card and a standalone
section in the gallery settings sidebar, alongside Ratings. Thumbnail interaction
contains the thumbnail-specific display and click controls.
The list is not migrated from older thumbnail preferences.

Primary and secondary settings apply to full galleries. Assigning **Browser
context menu** (the unassigned action) to secondary leaves native browser
right-click behavior unchanged. Secondary can also open the contextual viewer
directly. Primary-menu activation works independently of the secondary
assignment. No action on primary performs no activation.

Review result filmstrips always open their contextual file on click and the
normal application context menu on right-click. They ignore the configured
primary and secondary actions. They follow the gallery display setting, overriding
**Footer** with **Footer · menu** and **Hover overlay** with
**Hover overlay · menu**, and **Overlay** with **Overlay · menu**.
Other variants, including **Hidden**, are unchanged.
Visible controls put all assigned actions behind one bolt menu, regardless of
tile width. Below-image action footers reserve 44 px within the fixed tile height,
and image widths follow the remaining image height. Footer strip keeps its
readable metadata inside the combined trigger. With no assigned actions, no
button or action-footer space is added. Open-file actions remain real contextual links. Right-click
and long-press retain the pointer anchor. When primary activation opens the
menu, **Open > Open details** preserves the source's contextual viewer link rather
than forcing standalone viewing.

`ThumbnailActionsProvider` adapts gallery metadata, review context, and configured
action types to the shared `FileActionsProvider` in `components/file-actions/`.
`useFileItemActions` resolves commands for a file using that executor. The
context menu orders configured quick actions first (inline or grouped depending
on their count), then Review, page-specific utilities (such as clearing API
views/viewtime), and standard actions. Standard actions retain their previous
order: Open, Trash/Archive, Ratings, then scratchpad and Hide from view together
in the final section. The interactive Ratings panel remains in the menu,
separate from configurable operations. Its controls use Left/Right arrow keys
to match their horizontal layout, with Escape returning to the service list.
Only the highlighted control is in the Tab order, rather than a separate
sequence of tabbable buttons. The executor delegates to shared
file-action hooks, preserves source-scoped hiding and review ordering, and
clears one viewing statistic without changing the other. Missing statistics or
Edit file times permission disable the clear actions. Archive/Unarchive and
Trash/Undelete are adaptive choices: presentation follows rendered file state,
while activation reads the current owning-gallery metadata. Missing state and
permanently deleted files remain unavailable. Unavailable primary/secondary
commands explain the reason without dispatching; buttons and overflow items
expose disabled states and descriptions.
All mutation-backed commands expose their pending state separately from
unavailability, including management, rating, tag, scratchpad, and viewing-statistics
actions. Pending quick-action buttons retain their appearance and keyboard focus
while blocking repeat activation; unavailable actions still use normal disabled styling.

The typed `quick-actions.ts` catalog contains shared labels and icons;
`file-commands.ts` owns shared command types and command-only definitions.
`thumbnail-action-definitions.ts` adds thumbnail-specific presentation choices.
Shared execution, quick-action items, rating menus, and rating icons live in
`components/file-actions/` and do not depend on thumbnail components or settings.
An exhaustive executor switch resolves command behavior, and settings explicitly
render the rating/tag editors. Shared file-action hooks do not depend on
thumbnail modules. The executor mounts a fixed number of mutation hooks per
surface; one mutation-cache observer notifies only subscribers for the affected
file, so unrelated thumbnails do not rerender when a mutation starts or ends.
Pending requests survive menu closure in the shared query-client cache. The
context menu and the interactive Ratings panel mount their presentation only
when opened. Rating services are fetched for the panel unless a configured
rating/tag command already requires them.

**Quick rate** and **Quick tag** are parameterized commands, distinct from
the Ratings controls popup. Each binding stores one `operation`: ratings select
a service and preset value (Like, Dislike, or numerical value), or a
counter adjustment; tags select a local domain and an Add/Remove storage tag.
Quick-tag labels read `Add "tag" to My tags` or `Remove "tag" from My tags`,
using the configured domain's actual name.
Rating labels describe the change directly, such as `Add to Favourites`,
`Remove from Favourites`, `Set Quality to 3/5`, and `Increase Count by 1`.
The same configuration works for click bindings and quick actions. Labels
include the operation and selected service/domain.
Preset ratings toggle between their configured value and unrated; Clear is not
a separate quick-action configuration. Toggle execution reads the latest
owning-gallery metadata, including when a previously rendered handler is reused.
Counter adjustments continue incrementing/decrementing on every invocation.
Interactive rating menus and Review keep their existing explicit-set behavior.
Expanded rating buttons show the service shape, filled when that preset is
applied; numerical buttons also show their preset value and keep inactive custom
icons fully opaque. Counter buttons use the service-colored shape with a small, uncolored
plus/minus suffix. Rating buttons use the service's theme-adjusted 20% color tint
on hover/focus. Menu entries show just the service icon without a number/sign,
with an explicit nonshrinking icon size so custom SVG shapes remain visible.

The command resolver accepts the complete action object, so two buttons in the
same family can retain different values or tags. Incomplete configurations stay
visible but disabled with an explanation. Missing/read-only services, permissions,
invalid rating values, and pending requests also expose their reasons.
Rating commands reuse `useFileRatingActions`; tag commands use
`useFileTagActions` with the owning-gallery reader and existing tag mutation.
Known unchanged tags do not dispatch; unknown storage state is not fabricated
as empty. Tag caches update only after success, and mutation error feedback
survives menu/runtime closure. Rating and tag-editing commands never fetch
individual detail metadata.

**Show file tags** opens one scrollable file-tag sheet per gallery or filmstrip,
without opening the file. It reuses the tag sidebar's filtering, sorting,
keyboard navigation, and full tag actions. It always shows all namespaces and
needs no configuration. The sheet header pairs a small thumbnail with compact file
type, size, dimensions, and duration information when available.
The source thumbnail keeps the same highlight as an open
context menu until the sheet closes or switches to another file.

**Search by namespace** configures a namespace (initially `creator`) and
Any (OR, default) or All (AND). The searchable namespace picker uses Hydrus
namespace colors and sort presets, with custom entry for unlisted namespaces
or when client options are unavailable. It creates a new app search from the clicked
file's current displayed tags in that namespace, using the all known tags
service. Other namespaces, pending tags, and raw storage-only tags are excluded.
The namespace group is ANDed with normal new-search defaults, preserving default
groups, file domain, sort, and instant/manual search behavior. The most recently
modified saved search is opened instead of creating another when its current
staged query, sort, and file domain match, ignoring rule IDs and rule order.
Reusing a search does not alter it. A namespace with no matching tags reports that fact instead
of creating an unrestricted search.

Both discovery actions require permission to search for and fetch files and are
available as quick actions and primary/secondary click bindings. Tags are loaded
only when invoked, reusing cached metadata where available; namespace searches
fetch individual metadata only when tags are missing. Repeated clicks while a
file's search is being prepared cannot create duplicate pages. Fetch failures
produce explicit feedback; the tag sheet offers Retry.

**Pick rating** configures one rating service without a preset
value. Thumbnail buttons and primary/secondary click bindings open that service's
controls directly; combined, overflow, and context menus show its service submenu.
Opening or navigating the controls never changes a rating. Selecting a value
uses the existing rating mutation and permission/read-only guards. Missing or
unavailable service selections display an explanation rather than another service.
Its context-menu parent reads `Pick Quality rating` rather than only the
service name. The all-services Ratings menu keeps its service-name labels.
Pick rating buttons and submenu parents show a neutral outline of the selected
service's shape, or its custom SVG in the inherited text color. Inc/dec services
keep their colored, filled square with the service's outline color, matching
Quick rate. Button tooltips use the same
`Pick Quality rating` wording.
**Quick rate** toggles its configured value immediately.
Its action-picker icon and **Quick tag** use bolt variants to distinguish these immediate actions.
Direct rating popups fit their controls without a minimum menu width.
Thumbnail action popups prefer above their trigger, flipping below when needed
instead of opening alongside it.

Hover zoom remains independently configurable while thumbnail controls are shown.
The interaction layer stays outside the visual, so its buttons neither move nor
enlarge with the thumbnail. Thumbnail gallery settings, under **Thumbnail interaction**,
offers nine **Quick actions display** modes:

- **Hover overlay** (`hover-overlay-bottom`, default): full-width, square action segments over the bottom of the
  image, above file info, without additional item height.
- **Hover overlay · menu** (`hover-overlay-bottom-combined`): the same on-image row with one full-width bolt menu.
- **Overlay** (`overlay-bottom`): the same segmented on-image row, always visible on both pointer and touch devices.
- **Overlay · menu** (`overlay-bottom-combined`): the always-visible on-image row with one full-width bolt menu.
- **Floating menu button**: one floating 44 px bolt button inset from the image's
  bottom-right corner, above file info when shown. It always opens a combined
  menu and adds no item height.
- **Footer**: full-width, square action segments between the
  image and file-info strip. A 44 px spacer reserves their height in the content
  and masonry estimates only when controls are present.
- **Footer · menu**: the same reserved footer row, with all assigned actions
  behind one full-width bolt menu, even when only one action is assigned.
- **File info strip · menu**: the file-info strip grows from 24 px to a 44 px full-width action
  target, keeping its metadata visible with space reserved for one icon on the right.
  All assigned actions open in a combined menu, including a single action.
  Masonry estimates and content spacers reserve the same 44 px instead of adding
  a separate metadata footer. Review filmstrips keep their overall height and
  reduce image space accordingly. With no actions, the strip remains a
  non-interactive 24 px footer. Hiding **Show footer strip** also hides this target.
- **Hidden**: no quick-action controls or reserved action height. Metadata,
  primary clicks, and right-click behavior remain unchanged.

Footer, Overlay, and Hover overlay also work with the file-info strip hidden. Their controls
are icon-only and use at least 44 px targets. All modes retain
accessible names and hover titles. Button states
do not animate. Overlay, Hover overlay, and Button use dark backgrounds at 15% opacity with light
icons at rest in either theme. Button controls remain visible, including in
review filmstrips. On fine-pointer devices, Hover overlay
controls appear only while the card is hovered, the card or a control has keyboard focus,
or a menu is open. Touch devices keep them visible.
The Hover overlay fade uses the hover zoom duration setting and the same ease-out curve.
Footer and Footer strip controls are flat at rest and use the sidebar buttons'
solid theme highlight on hover, keyboard focus, press, and while expanded,
without opacity-based color adjustments.
At rest, Footer strip matches the non-interactive metadata strip's muted
background, text color, and normal font weight.
The interactive strip renders its metadata inside the button so its background
does not cover the text. Overlay, Hover overlay, and Button controls
use menu-style accent colors on hover, keyboard focus, or
an open overflow menu: the light theme's accent at 80% opacity or the dark theme's
primary color at 50% opacity. On-image backgrounds paint once per button, without
an additional dark row or card backing, so the image shows through.
Highlighted icons use 80% foreground opacity in light mode and remain
fully opaque in dark mode.
All combined variants use a
filled bolt on hover, keyboard focus, or while their menu is open.
Quick-action controls and their overflow popups have no decorative borders,
dividers, rings, or shadows. Button backgrounds paint to their outer edge;
keyboard-focus indicators are retained. Focused actions get a solid 3 px
inset ring (black in light theme, white in dark) so all four sides stay visible
without clipping. The whole-card
focus ring is reserved for its primary target, not quick-action focus.
All gallery cards use 4% image-only hover zoom, matching review filmstrip cards.
Keyboard focus and arrow-key navigation reveal on-image quick actions, including
when focus is on the primary file target. Image zoom remains pointer-hover only.
Adjust `THUMBNAIL_HOVER_ZOOM_SCALE` in
[`thumbnail-gallery-item-frame.tsx`](../../../src/components/thumbnail-gallery/thumbnail-gallery-item-frame.tsx)
to tune both surfaces (`1.04` means 4% zoom; `1` means no zoom).
Card dimensions, controls, and file info stay stationary, including while menus
are open and when no quick actions are configured.
The below-image footer keeps its solid surface. Hover zoom remains guarded by `pointer-hover`, so touch press
never enlarges a tile.

Thumbnail translations and heights snap to the physical pixel grid. Fractional
lane offsets, virtual-row offsets, and aspect-ratio-derived heights otherwise
anti-alias the hover background against the image, producing a bright one-pixel
rim, especially over light images. Missing or invalid device pixel ratios fall
back to 1.

Grouping is part of the selected display variant; there is no separate combining
toggle. Combined variants put every assigned action behind one bolt menu, even
on narrow tiles. With no assigned actions, there is no button. The display preference
belongs to the gallery store, independently of the action profiles. Multi-file
review actions are excluded from configurable thumbnail actions and remain
available in the context menu. The settings pickers group choices by purpose
and omit empty groups.

The configured action list remains unlimited. Expanded rows have at most **five
slots total**, including overflow: up to five actions if all fit, otherwise up to
four actions plus an ellipsis trigger. Narrower rows overflow sooner. Full-width
footers fit one slot per 44 px.
The remaining actions appear in configured order in the menu. With one slot,
all actions go into overflow when more than one is assigned; if no slot fits,
the expanded row is hidden.

The frame uses private `cva` variants for row and control styling, keyed by the
gallery's display modes. The layout helper owns responsive 44 px slots, combined
menus, and Hidden behavior. The frame receives one display mode rather than
separate appearance and grouping inputs.

Responsive overflow uses three dots; grouped actions and filmstrips use a bolt
that fills only while its menu is open, except Footer strip mode's additional
hover and keyboard-focus feedback.
Open-file overflow items preserve real contextual
links. The overflow popup does not execute the thumbnail's secondary action on
right-click. If resizing removes the overflow trigger, its popup closes, tile
menu presentation clears, and focus returns to the primary target without
scrolling.

This width calculation applies to expanded gallery actions only. Preferred thumbnail width
and minimum-column settings retain their existing behavior, including shrinking
tiles; button fitting neither changes columns nor adds a measurement observer
per thumbnail. Filmstrips use the chosen layout's combined variant or hide
controls when Hidden is selected.

Outstanding management, viewing-statistics, and scratchpad requests remain
visible after reopening a menu. Scratchpad completion feedback and optional
source hiding await the request directly rather than relying on a per-call
mutation observer callback that can disappear when the popup unmounts.

Quick actions live in the interaction layer as siblings of the primary action,
never as descendants of its link or inside the visual. Keyboard focus
identifies the current positional navigation target. Future selection is a
separate file-ID-based state and is not implemented by the frame.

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
Only events originating inside the grid's DOM are handled; portalled menus keep
their own keyboard navigation without moving focus to another thumbnail.
Root thumbnail menus retain focus on Left and Right. Left still returns from a
submenu; Escape closes the root.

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

Tile reflow uses a non-overshooting ease-out curve so lane changes, including
screen rotation, approach their destination without bouncing back. Spatial reflow
transitions are enabled only when the user has not requested reduced motion.
All tiles use the configured reflow duration directly, without per-lane duration
multipliers or post-render timing updates.

Horizontal destinations use a pixel lane stride captured with the tile width and
lane count in the same debounced measurement. Resizing the container cannot move
those destinations independently before the next layout update. Lane selection,
gap calculations, and device-pixel snapping are unchanged.

Hidden tiles fade out in place for up to 120 ms with an ease-in curve while
surviving tiles immediately reflow into their new positions. The gallery's
Motion presence boundary retains only the exiting visual, not a layout
slot; exiting tiles are inert, hidden from accessibility, and unregistered from
keyboard navigation. Ordinary virtualization removals do not fade. Reduced motion
or a zero reflow duration removes tiles without animation. Showing a file again
during its exit cancels removal and restores the same tile.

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

// In components/thumbnail/thumbnail-image.tsx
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
