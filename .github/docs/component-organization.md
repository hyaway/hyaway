# Component Organization

> **Status**: Active pattern used throughout the codebase

This document describes where components live and why.

## Directory Structure

```
src/components/
├── app-shell/          # App-level layout components
├── file-actions/       # Shared file commands, quick-action items, rating menus
├── file-detail/        # File viewer and detail components
├── page-shell/         # Page-level layout primitives
├── settings/           # Shared settings components
├── tag/                # Tag-related components
├── thumbnail/          # Shared thumbnail rendering with original/optimized sources
├── thumbnail-gallery/  # Gallery display components
└── ui-primitives/      # Base UI components (shadcn/ui style)
```

## Component Categories

### UI Primitives (`ui-primitives/`)

Low-level, unstyled or minimally styled building blocks. These are the foundation for all other components.

**Examples:**

- Button, Card, Dialog, Dropdown
- Input, Label, Select, Slider
- Tooltip, Popover, Sheet

**Characteristics:**

- No business logic
- Highly reusable
- Based on Radix UI / Base UI primitives
- Follow shadcn/ui patterns

### App Shell (`app-shell/`)

Application-level layout components that appear on every page.

**Examples:**

- `app-header.tsx` - Main header with navigation
- `app-sidebar.tsx` - Main sidebar
- `floating-header.tsx` - Mobile header behavior
- `theme-switcher.tsx` - Dark/light mode toggle

**Characteristics:**

- Singleton instances
- Manage global layout concerns
- Often use portals for overlays

### Page Shell (`page-shell/`)

Page-level layout primitives for consistent page structure.

**Examples:**

- `page-heading.tsx` - Page title and description
- `page-loading.tsx` - Loading state
- `page-error.tsx` - Error state
- `empty-state.tsx` - Empty content state

**Characteristics:**

- Composable building blocks
- Used by route components
- Handle common page patterns

### Feature Components

Domain-specific components organized by feature:

| Folder               | Purpose                                         |
| -------------------- | ----------------------------------------------- |
| `thumbnail-gallery/` | Grid display of file thumbnails                 |
| `file-actions/`      | Surface-independent file commands and action UI |
| `file-detail/`       | Individual file viewing and info                |
| `thumbnail/`         | Shared thumbnail rendering across features      |
| `tag/`               | Tag badges, lists, sidebar                      |
| `settings/`          | Settings controls and containers                |
| `videojs/`           | Owned Video.js skin source and player UI        |

`file-actions/` owns `FileActionsProvider`, `useFileItemActions`,
`useFileRatingCommands`, `FileQuickActionsMenu`, quick-action menu items, and rating menu/icon
presentation. Its provider accepts a metadata reader, configured action types,
and optional review context. It does not import gallery or file-detail modules
or thumbnail interaction settings. Gallery, file details, and Review consume this
shared module; consumers do not own one another's quick-action implementations.

`videojs/` contains Video.js's Compat video/audio skins installed through its
Shadcn registry, not Base UI/shadcn styling. Player/media state comes from
`@videojs/react`; local skin files own control composition and styling.
File-detail viewer wrappers add theater, sizing, fullscreen-boundary behavior,
and quick actions, and Review consumes those wrappers. Shared file actions
depend only on the neutral player button and Video.js's control-lock API.
`FileOpenAction` uses router link-component props with an optional synchronous,
event-independent `onClick` callback. Gallery and shared menu Open surfaces
receive it as `fileLink` and spread it directly into links. Secondary Open
invokes that callback before programmatic navigation without a fabricated event.
No extra callback prop or provider is needed. `useFileOpenActionBuilder` composes
a destination builder with metadata-cache preparation; callers supply the full
file metadata object.
ESLint enforces
these import restrictions for production modules.

`ThumbnailActionsProvider` is a gallery-specific adapter that supplies the
owning-gallery metadata reader, review context, and applicable click/quick-action
types. File details and Review supply their single-file metadata reader and relevant
shared quick-action types directly, without Review source/queue context.
The shared quick-action menu defaults to a tag sheet. File details and Review
request the existing tags sidebar instead, forcing its mobile drawer in
theater/fullscreen mode;
the executor retains permissions and availability checks for either presentation.
Gallery display modes and context-menu sections stay
inside `thumbnail-gallery/`.

`ThumbnailImage` is shared by gallery items, page previews, and tag sheets.
Import it directly from `components/thumbnail/thumbnail-image.tsx`, not through
a gallery module. Shared thumbnails retain thumbnail-specific names; sharing
requires independent ownership, not generic terminology.

## Where to Put New Components

### Decision Tree

```
Is it a basic UI element (button, input, card)?
  → ui-primitives/

Is it used in the app shell (header, sidebar)?
  → app-shell/

Is it a page layout primitive (heading, loading, error)?
  → page-shell/

Is it specific to a feature (gallery, file viewer, tags)?
  → Appropriate feature folder

Is it only used by one route?
  → routes/{route-group}/-components/
```

### Route-Specific vs Shared

**Put in `routes/{group}/-components/` when:**

- Only used by routes in that group
- Tightly coupled to route-specific logic
- Unlikely to be reused elsewhere

**Put in `src/components/` when:**

- Used by multiple routes
- Could reasonably be reused
- Has no route-specific dependencies

## Import Patterns

### Shared Components

Always use the `@/` alias:

```tsx
import { Button } from "@/components/ui-primitives/button";
import { ThumbnailGallery } from "@/components/thumbnail-gallery/thumbnail-gallery";
```

### Route-Specific Components

Use relative imports:

```tsx
// In routes/(settings)/settings.ux.tsx
import { ResetAllUxSettingsCard } from "./-components/reset-all-ux-settings-card";
```

### No Barrel Files

Import directly from source files, not `index.ts`:

```tsx
// ✅ Do this
import { Button } from "@/components/ui-primitives/button";

// ❌ Not this
import { Button } from "@/components/ui-primitives";
```

## File Naming

- **Files**: `kebab-case.tsx`
- **Components**: `PascalCase`
- **One component per file** (with small helpers allowed)

```tsx
// thumbnail-gallery-item.tsx
export function ThumbnailGalleryItem() { ... }
```

## Co-located Files

Keep related files together:

```
thumbnail-gallery/
├── thumbnail-gallery.tsx           # Main component
├── thumbnail-gallery-item.tsx      # Item subcomponent
├── thumbnail-gallery-skeleton.tsx  # Loading state
└── thumbnail-gallery-display-settings-popover.tsx  # Settings
```

## Related Docs

- [Settings Architecture](./settings-architecture.md) - Settings component patterns
- [Routing Conventions](./routing-conventions.md) - Route-specific component placement
