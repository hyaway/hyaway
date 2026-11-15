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
| Pages display     | `pages-display-settings.tsx`             | `PAGES_DISPLAY_SETTINGS_TITLE`             |
| Scratchpad        | `scratchpad-settings.tsx`                | `SCRATCHPAD_SETTINGS_TITLE`                |
| Media viewer      | `file-viewer-settings.tsx`               | `FILE_VIEWER_SETTINGS_TITLE`               |
| File details      | `file-detail-settings.tsx`               | `FILE_DETAIL_SETTINGS_TITLE`               |
| Watch history     | `history-settings.tsx`                   | `WATCH_HISTORY_SETTINGS_TITLE`             |
| Search limits     | `search-limits-settings.tsx`             | `SEARCH_LIMITS_SETTINGS_TITLE`             |
| Random inbox      | `random-inbox-settings.tsx`              | `RANDOM_INBOX_SETTINGS_TITLE`              |
| Recent files      | `recent-files-settings.tsx`              | `RECENT_FILES_SETTINGS_TITLE`              |
| Review controls   | `review-controls-settings.tsx`           | `REVIEW_CONTROLS_SETTINGS_TITLE`           |
| Review queue      | `review-queue-settings.tsx`              | `REVIEW_QUEUE_SETTINGS_TITLE`              |

### Thumbnail interaction preferences

The thumbnail gallery's **Interaction** section shows one action list. Primary
click and secondary/right-click are fixed entries without remove controls; added
thumbnail-button entries can be removed. Every entry uses the same structured
action picker and retains its stable
ID. For secondary, No action is labeled **Browser context menu** to clarify its
effect. Unassigning secondary replaces the former custom-context-menu toggle:
right-click then uses native browser behavior. Every activation performs one
action, not a Review-style bundle. The picker exposes all existing thumbnail
context-menu operations, including file management, open/download utilities,
scratchpad, review queue commands, source-scoped hiding, viewing-statistics
clearing, and Ratings. Ratings opens the existing controls; Review-style
preconfigured rating/tag actions will be added separately.

`thumbnail-action-definitions.ts` is the shared typed action catalog, including
picker labels/icons, presentation, execution family, and activation lifetime.
Definitions also own default configuration creation, command resolution, and
optional lazy editor rendering. The shared settings list does not branch on
action names to select editors.
`useThumbnailItemActions` shares the actual command handlers and availability
between bindings and the context menu. A per-item provider mounts only the
execution families needed by configured commands; an open menu adds missing
families and reuses the tile's existing ones. Popup-only settings keep rating
controls lazy.
Ratings uses the same activation/family structure as commands: its service
controls activate the ratings family only on service open. Configuration still
stores the action's `{ type }`, not runtime or presentation metadata.

Parameterized **Rating action** and **Tag action** choices add an `operation`
to the saved action. Incomplete service/value/tag drafts are retained for editing
but cannot execute. Edited tag text remains local to the editor until storage-tag
cleaning succeeds; a failed validation cannot leave an executable raw tag.
Single-operation editors reuse Review's service/value
controls and storage-tag autocomplete/cleaning without Review bindings, bundles,
or history semantics. Fixed primary/RMB entries and optional buttons share these
editors. Selecting a rating service does not implicitly select Clear.
Actions unavailable for a file, source view, API permission, or pending request
are disabled and expose their reason. The gallery and interaction persistence
versions do not change when adding action choices.

The button list is unlimited. At runtime, actions fit one row using the actual
tile width, with a three-dot overflow menu for actions that do not fit. The
settings note explains that tiles below 52 px cannot show a button row; minimum
columns may force this shrinkage regardless of the preferred width. No setting
or persistence version is added for this responsive presentation.

`thumbnail-interaction-settings-store.ts` owns the action model, defaults,
mutations, selectors, and independent persistence at
`hyaway-thumbnail-interaction-settings`. Like Review, its bindings are
profile-backed: `activeProfileId` selects a profile from `profiles`, with each
profile holding `{ id, name, bindings: { actions } }`. Each action binding contains
`{ id, trigger, action }`, with `trigger` identifying primary, secondary, or an
on-thumbnail button. The store protects fixed entries from removal and edits all
entries through the same methods.
All new/migrated settings start on **Default**, with primary set to Open file,
secondary set to Open context menu, and no added buttons by default. No profile
picker or management UI is exposed yet.

Only the previously committed right-click context-menu preference is translated
from gallery settings into the secondary binding (Open context menu or No action),
without rewriting gallery data. Gallery persistence
remains at version 1 with its original version-zero image-loading migration
unchanged. New action bindings start at their defaults; intermediate, uncommitted
state shapes do not receive migrations. Existing independent preferences take
precedence, and a failed copy does not discard the legacy source.
The thumbnail card and all-appearance reset explicitly reset both stores;
resetting only the gallery store affects presentation, not interactions.

Hover zoom remains independently configurable in **Animation** even when the
action buttons are shown. Thumbnail controls live outside the scaled visual,
so hover zoom never moves or enlarges them. Shared page/popover settings expose
the same controls and respect `idPrefix`.

### Review image-loading policy

File pages and Review share `resizeInitialImage` and `initialPreviewQuality` in `file-viewer-settings-store.ts`. Defaults are resizing enabled and quality 95. The **Resized image quality** slider displays numeric values from 40 to 100; 100 requests lossless WebP (`render_quality=101`). Quality values affect only the initial resized image, not detail checkpoints or full-size project rendering.

`FileViewerSettings` exposes these controls in a separate **Image quality** accordion section using `SwitchField` and a conditional `SliderField`, with `idPrefix` applied as usual. The existing card and popover wrappers expose it on file pages and in Review. **Image** keeps expanded-image/background settings. Existing viewer and appearance resets automatically include both new preferences.

When resizing is enabled, supported static images/project renders larger than the physical screen start screen-sized regardless of file size; fitting images are not upscaled and animated originals keep their source. When disabled, originals/full-size project renders load directly. Gallery source, quality, and size-threshold settings remain separate.

Review uses a metadata-fitted blurhash while the main source loads. Only the top card requests detail on zoom away from Fit. The 32 MiB bitmap trigger applies to the lossless detail ladder, not initial resizing. Checkpoints grow through decoded budgets of **16, 32, 64, 128, 256, and 512 MiB**, then the original; levels are selected by zoom/DPR and never downloaded in sequence.

Wheel/pinch detail loads wait for 150 ms without a meaningful zoom change, using the latest final scale rather than the highest transient demand. Zoom rendering and the badge remain immediate and independent. Returning to Fit clears queued demand; navigation/demotion cancels it. A source finishing during renewed zoom input is held until settling without changing the displayed geometry. Smart zoom and the one-way **O** shortcut remain immediate; O always bypasses checkpoints. Explicit retries remain immediate, and continuous zoom does not create retry loops.

There is no persistent Original button or loaded-status indicator. Review and file viewers share an indeterminate, pulsing inset loading outline on all four sides when a checkpoint/original remains pending for 200 ms. This delays feedback only, not image requests/decoding; quick loads stay quiet, and completion, failure, or cancellation removes the outline immediately. Its transparent center and pointer-transparent overlay preserve image visibility and interaction. Continued zoom after a failed request does not repeatedly retry it; explicit O/notification retry remains available. Original metadata dimensions define geometry throughout, so source upgrades preserve zoom/pan. Leaving the top cancels unfinished upgrades while retaining decoded detail for the exit. The common loader is [use-progressive-image-source.ts](../../src/hooks/use-progressive-image-source.ts).

Cold-image blurhash placeholders dissolve away over 100 ms after decode; cached images and predecoded detail upgrades skip the effect. The effect changes only placeholder opacity, not the main image's opacity or blur. Reduced motion disables the visual transition. The active image follows Motion's measured dimensions without CSS fit caps, including the first wheel/pinch frame before batched zoom state commits. Any explicit scale different from Fit enables zoomed presentation; minimum/Fit snapping tolerances are relative to their reference scale, not absolute increments of original-size zoom. The image viewer isolates its blurhash, image, and controls in a local stacking context so sibling file-state/rating badges and drag-decision overlays remain above them.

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
