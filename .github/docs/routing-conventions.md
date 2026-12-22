# Routing Conventions

> **Status**: Active pattern used throughout the codebase

The project uses TanStack Router's file-based routing with specific organizational patterns.

`/recovery/` is a standalone static utility in `public/recovery/`. Keep it out of the router, service worker precache and navigation fallback so it works when the app cannot start. Link to it only from documentation.

## Key Concepts

### Pathless Route Groups `()`

Folders wrapped in parentheses organize routes without affecting the URL structure:

```
src/routes/
├── (settings)/           # Pathless group
│   ├── settings.tsx      # /settings (not /(settings)/settings)
│   └── settings.ux.tsx   # /settings/ux
└── (galleries)/          # Another pathless group
    └── gallery.tsx       # /gallery
```

**Use for:**

- Grouping related routes
- Co-locating route-specific components
- Keeping the routes folder organized

### Component Co-location with `-` Prefix

Files and folders starting with `-` are ignored by TanStack Router:

```
src/routes/
└── (settings)/
    ├── -components/              # Ignored by router
    │   ├── feature-settings-card.tsx
    │   └── another-component.tsx
    ├── -hooks/                   # Also ignored
    │   └── use-settings-form.ts
    └── settings.tsx              # Actual route
```

**Use for:**

- Route-specific components (`-components/`)
- Route-specific hooks (`-hooks/`)
- Route-specific utilities (`-utils/`)
- Any file that shouldn't become a route

### Layout Routes with `_` Prefix

Routes starting with `_` are layout routes that wrap children:

```
src/routes/
├── _auth.tsx             # Auth layout (wraps all _auth/* routes)
└── _auth/
    ├── dashboard.tsx     # /dashboard (requires auth)
    └── profile.tsx       # /profile (requires auth)
```

## Current Route Structure

```
src/routes/
├── __root.tsx              # Root layout (app shell, providers)
├── _auth.tsx               # Auth layout (connection check)
├── index.tsx               # Home page (/)
│
├── (settings)/             # Settings routes group
│   ├── -components/        # Settings-specific components
│   ├── settings.tsx        # /settings layout
│   ├── settings.index.tsx  # /settings (index)
│   ├── settings.ux.tsx     # /settings/ux
│   └── settings.client-api.tsx  # /settings/client-api
│
└── _auth/                  # Protected routes
    ├── (file)/             # File detail group
    │   ├── -components/    # File-specific components
    │   └── file.$fileId.tsx    # /file/:fileId
    │
    ├── (galleries)/        # Gallery routes group
    │   ├── -components/    # Gallery-specific components
    │   └── ...gallery routes
    │
    ├── (review)/           # Review queue and session-only result viewers
    │   ├── review.tsx      # /review layout
    │   ├── review.index.tsx # Active Review; redirects empty → setup, complete → results
    │   ├── review.setup.tsx # Empty-queue setup & swipe bindings; redirects active/complete
    │   ├── review.results.tsx # Completed-only Results layout
    │   ├── review.results.index.tsx # /review/results summary and filmstrips
    │   ├── review.results.$direction.tsx # Action breadcrumb layout
    │   ├── review.results.$direction.index.tsx # Session-only group gallery
    │   └── review.results.$direction.$fileId.tsx # /review/results/:direction/:fileId
    │
    └── (remote-pages)/     # Pages routes group
        ├── -components/    # Pages-specific components
        └── ...pages routes
```

## Import Rules

### Within a Route Group

Use **relative imports** for route-specific components:

```tsx
// In routes/(settings)/settings.ux.tsx
import { FeatureSettingsCard } from "./-components/feature-settings-card";
```

The Search index keeps grouping, navigation, the saved-search header, and the
hidden-search disclosure in `search.index.tsx`. Its route-local modules in
`(search)/-components/` are `search-entry-card.tsx` (card display, actions, and
renaming via `searchId`), `search-entry-list.tsx` (virtualization via `searchKeys`),
and `quick-tag-search.tsx` (form interaction via `onSearch`).

Search results keep collapsed tag controls in `system-predicate-builder.tsx`
and `system-field-combobox.tsx` without importing `react-querybuilder`. The
`search-query-editor.tsx` runtime loads only when the full builder opens or a
root entry is selected (and preloads on hover/focus of the builder toggle).

The Pages index keeps live search input state in `usePagesSearch`, while
`useDeferredPagesSearch` exposes a shared, trimmed deferred query through a
separate context. Result consumers must not subscribe to the live input context:
the grid's filtering, counts, empty states, and highlights use the deferred query,
which is also passed to the sidebar tree for filtering, expansion, and highlights.
Both search inputs stay synchronized immediately, without a debounce delay.

### From Shared Components

Use **`@/` alias** for shared components:

```tsx
// In any route file
import { Button } from "@/components/ui-primitives/button";
import { ThumbnailGallery } from "@/components/thumbnail-gallery/thumbnail-gallery";
```

### Never Import Across Route Groups

❌ **Don't do this:**

```tsx
// In routes/_auth/(galleries)/gallery.tsx
import { FileViewer } from "../(file)/-components/file-viewer"; // Wrong!
```

✅ **Do this instead:**

- Move the component to `src/components/` if shared
- Or duplicate if truly route-specific (rare)

## Dynamic Segments

`/review` owns the active Review state, redirecting empty queues to `/review/setup` and completed queues to `/review/results` with replacement; only active Review mounts decision handlers, keyboard shortcuts, or immersive-mode effects. `/review/setup` owns the empty-queue preparation view (swipe bindings and empty state) and redirects active or completed queues back to `/review` or `/review/results`. The Results index renders the existing completion summary/filmstrips using shared editable-binding derivation, without the active deck or mutation handlers.

The sidebar's Review link points directly to `/review/results` for completed queues, `/review/setup` for empty queues, and `/review` for active queues, avoiding intermediate redirects.

Completion filmstrips link to `/review/results/$direction/$fileId`. Each non-empty summary item and filmstrip heading (label and count) links to `/review/results/$direction`, a session-only gallery built from that group's exact ordered file IDs, without a separate gallery button. Summary links use internal padding for hover/focus feedback; zero-count items stay non-interactive. The file viewer's parent breadcrumb opens this gallery. Group galleries and file viewers share `useReviewDirectionFileIds`, so previous/next stays in the same group. The standard gallery model, settings, and review-enabled footer are reused; **Review** starts a fresh queue from the group's gallery review order and returns to `/review`, replacing the concluded session. No search entry or Hydrus page is created.

The `/review/results` layout permits access only while the queue is complete, checking both before load and reactively while open. Active, cleared, or replaced queues redirect to `/review`. Breadcrumbs show **Review results → action label → File**; directions are prefixed only when multiple populated result groups have the same label, such as **Left skip** and **Up skip**. The redundant Review queue ancestor is omitted for concluded sessions. Group labels use the same binding descriptor and cached service names as completion. Summary filmstrip anchors remain available at `/review/results#review-{direction}` and account for the floating header with scroll margin.

The viewer derives its ordered group from the existing Review history in session storage; no Hydrus page or saved-results store is created. Previous/next, keyboard navigation, and swipes stay within the selected direction. Within a completed review, missing or invalid group membership follows the standard contextual-viewer fallback to `/file/$fileId`. Starting a new review or clearing the queue discards the old results.

Use `$` prefix for dynamic URL segments:

```
file.$fileId.tsx     → /file/:fileId
page.$pageKey.tsx    → /page/:pageKey
```

Access in component:

```tsx
import { Route } from "./file.$fileId";

function FileDetail() {
  const { fileId } = Route.useParams();
  // ...
}
```

## Search Params

Define search params schema in route file:

```tsx
import { createFileRoute } from "@tanstack/react-router";
import { z } from "zod";

const searchSchema = z.object({
  page: z.number().optional().default(1),
  sort: z.enum(["name", "date"]).optional(),
});

export const Route = createFileRoute("/_auth/gallery")({
  validateSearch: searchSchema,
});
```

Access in component:

```tsx
function Gallery() {
  const { page, sort } = Route.useSearch();
  // ...
}
```

## Related Files

- `src/routeTree.gen.ts` - Auto-generated route tree (don't edit)
- `vite.config.ts` - TanStack Router plugin configuration

## Permission Gating

Permissions control access at three levels. Each level serves a different purpose.

### 1. Route layout gates (`PagePermissionGate`)

Layout routes (e.g. `search.tsx`) wrap their `<Outlet>` in `<PagePermissionGate>`. Only list permissions that are **required** for the page to function at all. Do not include permissions for optional or degradable features.

```tsx
// routes/_auth/(galleries)/search.tsx
const PAGE_PERMISSIONS = [Permission.SEARCH_FOR_AND_FETCH_FILES];
// EDIT_FILE_TAGS is NOT listed — tag autocomplete degrades gracefully without it
```

### 2. Sidebar & homepage nav items (`requiredPermissions`)

The sidebar (`app-sidebar.tsx`) and homepage (`index.tsx`) use `requiredPermissions` arrays on nav items. These must match the route's `PagePermissionGate` — same permissions, nothing extra.

### 3. Query hooks (`useHasPermission`)

Each query hook checks the specific permission it needs via `useHasPermission()` in the `enabled` flag. Queries gracefully disable when their permission is missing. This is where optional permissions are enforced.

```tsx
// queries/tags.ts — requires EDIT_FILE_TAGS, not gated at route level
const canTags = useHasPermission(Permission.EDIT_FILE_TAGS);
enabled: isConfigured && canSearch && canTags && trimmed.length >= 3,
```

### Rule of thumb

- **Route gate / nav item**: Only permissions without which the page is **completely broken**
- **Query hook**: The specific permission that query's API endpoint requires
- Never duplicate a query-level permission up to the route gate unless the page is useless without it
