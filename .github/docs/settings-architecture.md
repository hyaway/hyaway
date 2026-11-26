# Settings Architecture

> **Status**: Active pattern used throughout the codebase

Settings follow a **shared controls + thin wrappers** pattern to eliminate duplication between settings pages and inline popovers.

## Overview

```
┌─────────────────────────────────────────────────────────────────┐
│  components/settings/                                           │
│  └── {feature}-settings.tsx                                     │
│      - Exports TITLE constant                                   │
│      - Exports shared <{Feature}Settings /> component           │
│      - Contains all form controls and state bindings            │
└─────────────────────────────────────────────────────────────────┘
                              │
              ┌───────────────┴───────────────┐
              ▼                               ▼
┌─────────────────────────────┐   ┌─────────────────────────────┐
│  Settings Card              │   │  Settings Popover           │
│  (settings page)            │   │  (inline on gallery pages)  │
│                             │   │                             │
│  - Thin wrapper             │   │  - Thin wrapper             │
│  - Imports shared component │   │  - Imports shared component │
│  - Wraps in <Card>          │   │  - Wraps in <SettingsPopover>│
│  - Uses TITLE constant      │   │  - Uses TITLE constant      │
└─────────────────────────────┘   └─────────────────────────────┘
```

## Current Settings Modules

| Feature           | Shared File                              | Title Constant                             |
| ----------------- | ---------------------------------------- | ------------------------------------------ |
| Thumbnail gallery | `thumbnail-gallery-display-settings.tsx` | `THUMBNAIL_GALLERY_DISPLAY_SETTINGS_TITLE` |
| Tags sidebar      | `thumbnail-gallery-display-settings.tsx` | `TAGS_SIDEBAR_SETTINGS_TITLE`              |
| Quick actions     | `quick-actions-settings.tsx`             | `QUICK_ACTIONS_SETTINGS_TITLE`             |
| Pages display     | `pages-display-settings.tsx`             | `PAGES_DISPLAY_SETTINGS_TITLE`             |
| Scratchpad        | `scratchpad-settings.tsx`                | `SCRATCHPAD_SETTINGS_TITLE`                |
| Media viewer      | `file-viewer-settings.tsx`               | `FILE_VIEWER_SETTINGS_TITLE`               |
| File details      | `file-detail-settings.tsx`               | `FILE_DETAIL_SETTINGS_TITLE`               |
| Watch history     | `history-settings.tsx`                   | `WATCH_HISTORY_SETTINGS_TITLE`             |
| Search limits     | `search-limits-settings.tsx`             | `SEARCH_LIMITS_SETTINGS_TITLE`             |
| Search retention  | `search-retention-settings.tsx`          | `SEARCH_RETENTION_SETTINGS_TITLE`          |
| Search deletion   | `search-deletion-settings.tsx`           | `SEARCH_DELETION_SETTINGS_TITLE`           |
| Random inbox      | `random-inbox-settings.tsx`              | `RANDOM_INBOX_SETTINGS_TITLE`              |
| Recent files      | `recent-files-settings.tsx`              | `RECENT_FILES_SETTINGS_TITLE`              |
| Review controls   | `review-controls-settings.tsx`           | `REVIEW_CONTROLS_SETTINGS_TITLE`           |
| Review queue      | `review-queue-settings.tsx`              | `REVIEW_QUEUE_SETTINGS_TITLE`              |

### Saved search retention

The Search data settings card and Search index popover share
`SearchRetentionSettings`, ordered as a **Search retention** heading, age sliders,
then a short description. Search UI uses **Delete** for removing saved searches
(including bulk actions) and **Clear** for emptying query fields.
Search store actions use `deleteSearchEntry`, `deleteHiddenSearches`,
`deleteUnpinnedSearches`, `deleteAllSavedSearches`, and `deleteExpiredSearches`.
Retention preferences are stored as numeric millisecond durations in
`hideUnpinnedSearchesAfterMs` and `deleteHiddenSearchesAfterMs`, with `null` for
**Never**. The sliders convert between days and milliseconds using `DAY_IN_MS`.
These are new settings fields and require no persistence migration. The saved
search store uses explicit versioned persisted-state types and one V0-to-V1
migration to add missing opening timestamps.

Saved-search card dropdowns include a read-only date section after the actions:
relative creation, last-opened, and last-edited times. Exact timestamps are
exposed through semantic `time` elements and their accessible labels.
Relative times use minutes below an hour and hours through 24h. All units use
numeric values rather than phrases such as **yesterday** or **last month**.
Only hidden searches with automatic deletion enabled also show **Will delete**,
with a relative time until deletion is due, then static **Soon** text without a
timestamp (cleanup occurs on rehydration). Hiding timestamps are not displayed.
Unpinned searches are hidden after 30 days by default,
using the more recent of last opened and last modified. The hiding age is
configurable from 1–30 days or can be disabled. Both age sliders put **Never**
at the maximum position. Hidden searches appear in a closed **Hidden
searches** section using the shared Collapsible primitive without an enclosing
box on the Search index.

Automatic deletion is disabled by default (**Never**); users can select 1–30
additional days beyond the hiding age. Hiding is derived by the
Search index; it does not persist a separate hidden state. Opening, editing,
renaming, or pinning a hidden search restores it. Pinned searches are exempt.
Disabling hiding restores hidden searches and prevents automatic deletion.

New searches and clones are considered opened at creation. The required
`lastOpenedAt` timestamp is initialized to the creation time; persistence version
1 fills missing opening timestamps with the migration time before expiry cleanup,
preserving existing timestamps.

The search layout records `lastOpenedAt` when its search ID changes, including
direct loads and contextual file pages, not router preloads or individual file
navigation. Expired searches are removed and persisted only when the store
rehydrates (including startup and cross-tab synchronization); there are no
cleanup timers. Deletion uses the combined hiding and deletion ages, measured
from the more recent opened/modified timestamp. Clones start with fresh timestamps.
Search list sorting includes **Last opened** for both the Search index and tag
menus; tag menus and bulk-deletion counts retain all unpinned searches, including
hidden ones.

The shared **Delete searches** section groups hidden, unpinned, and all saved
search deletion actions in both settings surfaces. Each action shows its count
and is disabled when empty. Hidden-search deletion uses the same age predicate
as the Search list, recalculated when clicked, and preserves pinned and recently
opened or modified searches.

### Review settings

Active Review's settings sidebar starts with **Media viewer**, **Review queue**, and
**Review controls**, followed by the shared file details, quick actions, and
ratings sections. Review controls expose keyboard shortcuts and swipe gestures, with
separate **Swipe actions** and **Swipe thresholds** sections. Swipe bindings
remain locked while a review queue exists; the controls card retains its
existing reset behavior. During active Review, the swipe actions section shows
the selected profile and effective direction actions as a read-only summary;
the editable profile and binding controls remain on the empty Review page and
in the controls card when the queue is empty.

The empty Review page offers preparation settings without duplicating its inline
swipe-action editor or showing a disabled clear-queue action. The results summary
instead exposes filmstrip background, horizontal spacing, entry animation, hover
zoom, and quick-action display settings, plus shared quick actions and rating
overlays. These controls edit the existing gallery and ratings preferences; the
filmstrip uses combined variants for applicable quick-action layouts. Results
group galleries and file pages retain their standard settings sidebars.

**Media viewer > Display** groups the image and video expanded preferences on
file pages and the appearance settings page. Review instead shows its theater
mode there; the appearance settings page also exposes it. Theater mode remains
a Review data preference reset by Review queue settings, not the Media viewer
reset. Review hides the file-page expanded preferences.

### Thumbnail interaction preferences

The shared **Quick actions** settings card edits the ordered, removable button
actions. In the gallery settings sidebar, **Quick actions** is a standalone
section alongside **Thumbnail gallery** and **Ratings**, using the same editor.
File viewer and active Review settings sidebars expose this shared **Quick actions**
section after **File details**, even when no rating services are available; empty
Review and the results summary also expose it.
Edits apply to the same action list across galleries, file viewers, and Review;
thumbnail-only display and click-behavior settings remain in gallery settings.
Actions can be reordered by dragging their left-side handles with a mouse or
touch, or by focusing a handle, pressing Space to pick up, using the up/down
arrows, and pressing Space to drop (Escape cancels). Reordering saves the shared
list only on drop, preserving action IDs and configuration. Handles have
numbered, action-specific accessible names and sit beside the action titles.
Each row keeps equal top and bottom padding, including while picked up.
The sortable list uses dnd-kit's built-in keyboard
instructions and drag announcements.
Handles preserve native touch scrolling. The default pointer sensor starts
touch reordering only after a 250 ms hold within 5 px of movement, then prevents
touch scrolling for the active drag. Do not apply `touch-none` to the handles:
it blocks normal scrolling before the long-press gesture activates.
Pointer drags use dnd-kit's `pointerDistance` collision detector, keeping first
and last drop positions reachable without falling back to card-shape overlap
when the pointer leaves the list or cards have different configuration heights.
Actions have numbered visible labels within subtly bordered, rounded cards,
with spacing between entries and a separate full-width Add quick action button.
Each card contains its title, action picker, remove button, and configuration;
horizontal padding keeps these groups clear in narrow settings sidebars.
The handle, title, and remove button share the card's header row.
Each complete sortable card is a separate React component receiving its stable
button object, index, and ID prefix; card controls and callbacks live in that
component, while the parent manages the list, adding actions, and drag completion.
The `QuickActionConfiguration` component owns the panel wrapper and uses one
type-narrowing switch to select its editor, returning no panel for actions
without options; there is no separate configurable-action type list.
The action picker spans the card's full content width beneath the header;
configuration sits underneath, aligned with the dropdown's left edge.
Configuration panels use a muted, bordered treatment when standalone.
Inside a quick-action card, their immediate panel wrapper is flattened
(no border, background, or extra padding) so the outer card alone groups the
action's controls. Individual input and selection controls retain their styling.
Picker and remove-button accessible labels include their action numbers.
In narrow containers,
tag domain selection sits on its own line below Add/Remove controls.
Gallery settings use the same order in the settings page and gallery sidebar:
**Gallery** covers layout, spacing, scroll position, and layout animations;
**Thumbnails** covers background, metadata strip, image loading, and hover zoom;
**Thumbnail interaction** starts with primary and secondary click bindings,
followed by quick-action display;
then the shared **Quick actions** and **Ratings** sections and the separate
**Tags sidebar** section follow. The sidebar hides Ratings when there are no
rating services. The thumbnail gallery reset still resets gallery and click
preferences, not shared quick actions, ratings, or tag sorting.
Grouping is chosen through the thumbnail display variant. Each
quick action appears as a thumbnail button and at the top of the context menu.
One or two actions appear directly; more than two are grouped together in a
**Quick actions** submenu.
Only the click-behavior selectors offer **Open context menu** and **Open quick
actions**. The latter uses the existing context menu with only the configured
quick-action items, even when thumbnail controls are hidden; neither popup
choice can itself be added as a quick action.
For secondary, No action is labeled **Browser context menu** and leaves
native right-click behavior unchanged. The all-services Ratings panel and
viewing-statistics clearing remain menu-only. The context menu orders quick
actions, Review, page-specific utilities (API views/viewtime clearing), then
standard actions. Scratchpad and Hide from view remain together at the bottom,
after Ratings; they are not promoted into the page-specific utilities section.
Action dropdowns open beside the field rather than over it, keeping the current
selection visible while choosing another action.

`quick-actions.ts` defines the shared action types and their labels and icons;
`thumbnail-action-definitions.ts` adds thumbnail and context-menu-only entries.
Settings explicitly render the rating/tag editors. A shared executor per
gallery or filmstrip resolves commands and availability for both quick actions
and context menus; it does not create an execution runtime per tile. Rating and
tag services load only when a configured command needs them or when rating
controls are opened.

Parameterized **Quick rate** and **Quick tag** choices add an `operation`
to the saved action. Incomplete service/value/tag drafts are retained for editing
but cannot execute. Edited tag text remains local to the editor until storage-tag
cleaning succeeds; a failed validation cannot leave an executable raw tag.
Single-operation editors reuse Review's service/value controls and storage-tag
autocomplete/cleaning without Review bindings, bundles, or history semantics.
Click bindings and optional quick actions share these editors. Selecting a
rating service does not implicitly select Clear. Quick rate and Pick rating
default to the first editable rating service and do not offer an empty service.
Quick rate defaults to Like for favourites and Increment (+) for counters;
numerical services require an explicit value. Switching services applies the
same defaults. Existing configured values are preserved.
Quick tag defaults to Add and the "my tags" domain (case-insensitive), falling
back to the first local tag domain; it does not offer an empty domain.
Thumbnail buttons and action menus use tag-plus/tag-minus icons for Add/Remove tag.
Quick rate offers preset values but no separate Clear action, including in
high-star-count dropdowns. Tapping the applied preset again clears it; counter
adjustments remain repeatable. Review's shared editor still offers Clear.
**Pick rating** instead saves only a `serviceKey`, reusing the
same service selector without value controls. It is available for quick actions
and click bindings, and opens that service's rating controls without changing
the current rating. **Quick rate** instead toggles its configured preset.
Actions unavailable for a file, source view, API permission, or pending request
are disabled and expose their reason.

**Show file tags** needs no configuration and displays all tags.
**Search by namespace** uses a list-search icon; **Find similar files** uses a
photo-search icon in action pickers and file actions.
**Search by namespace** uses `FileTagSearchActionEditor` for quick actions and
click bindings. It starts without a namespace and defaults to Any (OR), with All (AND) also
available. Its searchable namespace picker combines Hydrus namespace colors
and default namespace sort presets, excluding special color keys. Custom entry
remains available for unlisted namespaces or without client-options permission.
Option labels and the selected field use theme-adjusted namespace colors,
matching regular search controls.
These browse displayed tags and create searches, not
tag mappings, so they require fetch/search permission rather than tag-editing
permission. Namespace drafts with colons are invalid; namespace searches also
require a nonempty value.
**Find similar files** uses `FileSimilarSearchActionEditor` for quick actions
and click bindings. It offers Hydrus's exact, very similar, similar, and
speculative distance presets in a single editable distance field, shared with
the search builder. Custom non-negative distances commit on blur or Enter;
there is no separate custom mode or extra input. The resulting search has an
editable reference hash and distance.
Matching preset distances show their label beside the editable number; other
valid distances show **Custom**.

The quick-action list is unlimited. Its "Add quick action" picker appends the
chosen action directly, then resets for another selection; opening or dismissing
the picker does not create an action.
Quick-action pickers group Quick rate, Pick rating, Quick tag, and the discovery
actions under Ratings & tags, without root-level action shortcuts.
There is one submenu level for Ratings & tags,
File management, and Open & download.
Submenus support click/tap and keyboard navigation. Click-binding pickers put
all categories in submenus. Primary offers Open details and No action at the top
(with Open details also under Open & download); secondary keeps Open context menu, Open quick actions, and
Browser context menu at the top instead.
Appearance and grouping use one display
variant, independently of action profiles; there is no separate combining toggle.
The thumbnail-specific **Quick actions display** selector lives under
**Thumbnail gallery > Thumbnail interaction**, alongside the click bindings,
not in the shared action-list settings.
It is persisted as `quickActionsDisplayMode` in the gallery store:
**Footer**, **Footer · menu**, **Hover overlay** (default), **Hover overlay · menu**,
**Overlay**, **Overlay · menu**,
**File info strip · menu**, **Floating menu button**, and **Hidden**.
The selector groups choices by whether they appear on or below the thumbnail.
Footer, Hover overlay, and Overlay use full-width, icon-only segments above file info.
Overlay variants stay visible without hover on both pointer and touch devices;
Hover overlay variants reveal on hover, keyboard focus, or an open menu on pointer devices.
Their combined variants put every assigned action behind one full-width bolt
menu, including a lone action. Both Footer variants reserve 44 px in masonry
when controls can render. Footer strip makes the existing 24 px file-info strip
the combined-menu target, preserving metadata and adding no height. No actions
leave it non-interactive; hiding **Show footer strip** hides that target too.
Button uses one floating bolt menu without adding height. Hidden suppresses
quick-action controls and their reserved height, not metadata or click bindings.
Visible controls use image-only hover zoom to keep the controls and file info stationary.
Expanded rows fit the actual tile width and cap at five slots including
overflow: five actions if all fit, otherwise at most four plus the three-dot
menu. Narrower rows overflow sooner. Footer slots need 44 px each.
Minimum columns may force tiles below this width, hiding expanded controls.
Review filmstrips ignore the primary and secondary settings: click opens the
contextual file and right-click opens its normal context menu. Filmstrips follow
the gallery display mode, using the combined variant of Footer, Hover overlay,
and Overlay. Other modes, including Hidden, are unchanged.

`quick-actions-store.ts` persists a profile-backed shared list of
`{ id, action }` buttons at `hyaway-quick-actions`.
`thumbnail-interaction-settings-store.ts` persists
thumbnail-only click bindings at `hyaway-thumbnail-interaction-settings`.
Its active profile holds `{ id, name, bindings: { primary, secondary } }`;
new settings start on **Default** with Open details and Open context menu.
Quick actions default to an empty list in their own Default profile. Neither
profile picker nor management UI is exposed yet.

Stores initialize from their own defaults and hydrate only their own storage
keys. Preferences are never copied or migrated between stores; existing
thumbnail button preferences are not transferred to the shared quick-action
list. Gallery persistence remains at version 1 with its version-zero
image-loading migration.
The thumbnail card resets gallery and click settings but not shared quick
actions. The quick-actions card resets its list, and the all-appearance reset
resets all three stores.

Hover zoom remains independently configurable in **Thumbnails** even when the
action buttons are shown. Thumbnail controls live outside the scaled visual,
so hover zoom never moves or enlarges them. Shared page/popover settings expose
the same controls and respect `idPrefix`.

### Review image-loading policy

File pages and Review share `resizeInitialImage` and `initialPreviewQuality` in `file-viewer-settings-store.ts`. Defaults are resizing enabled and quality 95. The **Resized image quality** slider displays numeric values from 40 to 100; 100 requests lossless WebP (`render_quality=101`). Quality values affect only the initial resized image, not detail checkpoints or full-size project rendering.

`FileViewerSettings` groups these controls under **Image > Preview loading**, after the background settings, using `SwitchField` and a conditional `SliderField`, with `idPrefix` applied as usual. The existing card and popover wrappers expose them on file pages and in Review. Existing viewer and appearance resets include both preferences.

When resizing is enabled, supported static images/project renders larger than the physical screen start screen-sized regardless of file size; fitting images are not upscaled and animated originals keep their source. When disabled, originals/full-size project renders load directly. Gallery source, quality, and size-threshold settings remain separate.

Review uses a metadata-fitted blurhash while the main source loads. Only the top card requests detail on zoom away from Fit. The 32 MiB bitmap trigger applies to the lossless detail ladder, not initial resizing. Checkpoints grow through decoded budgets of **16, 32, 64, 128, 256, and 512 MiB**, then the original; levels are selected by zoom/DPR and never downloaded in sequence.

Wheel/pinch detail loads wait for 150 ms without a meaningful zoom change, using the latest final scale rather than the highest transient demand. Zoom rendering and the badge remain immediate and independent. Returning to Fit clears queued demand; navigation/demotion cancels it. A source finishing during renewed zoom input is held until settling without changing the displayed geometry. Smart zoom and the one-way **O** shortcut remain immediate; O always bypasses checkpoints. Explicit retries remain immediate, and continuous zoom does not create retry loops.

There is no persistent Original button or loaded-status indicator. Review and file viewers share an indeterminate, pulsing inset loading outline on all four sides when a checkpoint/original remains pending for 200 ms. This delays feedback only, not image requests/decoding; quick loads stay quiet, and completion, failure, or cancellation removes the outline immediately. Its transparent center and pointer-transparent overlay preserve image visibility and interaction. Continued zoom after a failed request does not repeatedly retry it; explicit O/notification retry remains available. Original metadata dimensions define geometry throughout, so source upgrades preserve zoom/pan. Leaving the top cancels unfinished upgrades while retaining decoded detail for the exit. The common loader is [use-progressive-image-source.ts](../../src/hooks/use-progressive-image-source.ts).

Image blurhash placeholders sit below the bitmap during loading and decoding, then disappear immediately after decode without a dissolve or reveal timer. The main image's opacity and blur are unchanged. The active image follows Motion's measured dimensions without CSS fit caps, including the first wheel/pinch frame before batched zoom state commits. Any explicit scale different from Fit enables zoomed presentation; minimum/Fit snapping tolerances are relative to their reference scale, not absolute increments of original-size zoom. The image viewer isolates its blurhash, image, and controls in a local stacking context so sibling file-state/rating badges and drag-decision overlays remain above them.

Review settings persistence is version 6. Migration drops the obsolete `imageLoadMode`, `renderQuality`, and `optimizeSizeThresholdMB` fields. History/immersive preferences and binding profiles are preserved. Image loading uses the shared viewer preferences instead. The source-mode selector, toggle, and mode-change badge are no longer present.

## File Locations

### Shared Settings Components

All shared settings live in `src/components/settings/`:

- `{feature}-settings.tsx` - The shared component with all controls
- `setting-fields.tsx` - Reusable field primitives
- `settings-popover.tsx` - Responsive popover/drawer container
- `settings-ui.tsx` - Header and layout primitives

### Settings Cards (for /settings page)

Cards live in `src/routes/(settings)/-components/` and are named `{feature}-settings-card.tsx`.

### Settings Popovers (inline on pages)

Popovers live near their usage:

- `components/thumbnail-gallery/thumbnail-gallery-display-settings-popover.tsx` - Used across multiple gallery pages
- `components/file-detail/file-viewer-settings-popover.tsx` - File detail page only
- `routes/_auth/(remote-pages)/-components/pages-display-settings-popover.tsx` - Pages only

## Creating New Settings

### Step 1: Create Shared Settings File

Create `src/components/settings/{feature}-settings.tsx`:

```tsx
import {
  useSomeSetting,
  useFeatureSettingsActions,
} from "@/stores/feature-settings-store";
import { SettingsGroup, SwitchField, SliderField } from "./setting-fields";

export const FEATURE_SETTINGS_TITLE = "Feature Name";

export interface FeatureSettingsProps {
  idPrefix?: string; // For accessibility when multiple instances exist
}

export function FeatureSettings({ idPrefix = "" }: FeatureSettingsProps) {
  const someSetting = useSomeSetting();
  const { setSomeSetting } = useFeatureSettingsActions();

  return (
    <SettingsGroup>
      <SwitchField
        id={`${idPrefix}some-setting`}
        label="Some Setting"
        checked={someSetting}
        onCheckedChange={setSomeSetting}
      />
    </SettingsGroup>
  );
}
```

### Step 2: Create Settings Card

Create `src/routes/(settings)/-components/{feature}-settings-card.tsx`:

```tsx
import {
  FEATURE_SETTINGS_TITLE,
  FeatureSettings,
} from "@/components/settings/feature-settings";
import {
  Card,
  CardContent,
  CardDescription,
  CardHeader,
  CardTitle,
} from "@/components/ui-primitives/card";

export function FeatureSettingsCard() {
  return (
    <Card>
      <CardHeader>
        <CardTitle>{FEATURE_SETTINGS_TITLE}</CardTitle>
        <CardDescription>
          Description of what these settings control.
        </CardDescription>
      </CardHeader>
      <CardContent>
        <FeatureSettings />
      </CardContent>
    </Card>
  );
}
```

### Step 3: Create Settings Popover (if needed)

Create near usage location:

```tsx
import {
  FEATURE_SETTINGS_TITLE,
  FeatureSettings,
} from "@/components/settings/feature-settings";
import {
  SettingsHeader,
  SettingsTitle,
} from "@/components/settings/settings-ui";
import { SettingsPopover } from "@/components/settings/settings-popover";

export function FeatureSettingsPopover() {
  return (
    <SettingsPopover label="Settings">
      <SettingsHeader>
        <SettingsTitle>{FEATURE_SETTINGS_TITLE}</SettingsTitle>
      </SettingsHeader>
      <FeatureSettings idPrefix="popover-" />
    </SettingsPopover>
  );
}
```

## Settings Primitives Reference

Available in `src/components/settings/setting-fields.tsx`:

| Component            | Description                             | Props                                                         |
| -------------------- | --------------------------------------- | ------------------------------------------------------------- |
| `<SettingsGroup>`    | Container with consistent spacing       | `children`                                                    |
| `<SwitchField>`      | Label + Switch toggle                   | `id`, `label`, `checked`, `onCheckedChange`                   |
| `<SliderField>`      | Label + Slider with value display       | `id`, `label`, `value`, `onValueChange`, `min`, `max`, `step` |
| `<ToggleGroupField>` | Label + Toggle group for enum selection | `id`, `label`, `value`, `onValueChange`, `options`            |

## Design Decisions

### Why shared components?

- **Single source of truth** - Settings logic defined once
- **Consistent UI** - Same controls everywhere
- **Easy updates** - Change once, update everywhere

### Why thin wrappers?

- **Context-appropriate containers** - Cards for pages, popovers for inline
- **Flexibility** - Easy to add new contexts (modals, sheets, etc.)
- **Clean separation** - Wrapper handles container, shared component handles content

### Why `idPrefix`?

When the same settings appear in multiple places (page + popover), form IDs must be unique for accessibility. The `idPrefix` prop ensures unique IDs across instances.
