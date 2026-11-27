# UI Primitives

> **Status**: Active pattern used throughout the codebase

## Overview

Base UI components following [shadcn/ui](https://ui.shadcn.com/) patterns. These are low-level building blocks built on Base UI primitives.

**For detailed API and usage examples**, use the shadcn MCP tool or visit [ui.shadcn.com/docs/components](https://ui.shadcn.com/docs/components).

**For Base UI primitives documentation**, see [base-ui.com/llms.txt](https://base-ui.com/llms.txt).

Video/audio controls are separate owned Video.js skin components under
`components/videojs/{video,audio}/shared/`. They use Video.js primitives and Compat styling,
except for player Settings and its action items, which use the app's Base UI
dropdown-menu primitives with Video.js option hooks. They were installed through the Video.js Shadcn registry; the
shared player button/tooltip provide consistent focus and touch behavior.
See [File Viewer](../features/file-viewer.md#videojs-setup-and-maintenance)
for installation and source-update guidance.

## Available Components

### Layout & Structure

| Component   | File              | Description                                        |
| ----------- | ----------------- | -------------------------------------------------- |
| Card        | `card.tsx`        | Container with header, content, footer             |
| Accordion   | `accordion.tsx`   | Expandable sections with keyboard-visible focus    |
| Collapsible | `collapsible.tsx` | Expandable content section                         |
| Separator   | `separator.tsx`   | Visual divider                                     |
| Sidebar     | `sidebar.tsx`     | App sidebar (modified for dual left/right support) |
| ScrollArea  | `scroll-area.tsx` | Custom scrollbar container                         |

> **Note:** The Sidebar component is **modified from shadcn's default** to support both left and right collapsible sidebars simultaneously. State is per-side via `useSidebarSide(side)` from `stores/sidebar-store.ts`. See [State Management](../state-management.md#sidebar-store) for details.

Accordion triggers use a `focus-visible` outline with a negative offset so the
focus indicator remains visible inside the root's clipped bounds, whether the
section is expanded or collapsed. Settings section headers retain horizontal
padding so their text and chevron do not touch the inset outline.

An explicit `setMobileOpen(side, true)` opens that sidebar as a modal drawer
even at desktop widths. Dismissing it restores the desktop sidebar rendering.
Open sidebar drawers pause global image and Review keyboard shortcuts.

### Forms & Inputs

| Component   | File               | Description                    |
| ----------- | ------------------ | ------------------------------ |
| Button      | `button.tsx`       | Clickable button with variants |
| Input       | `input.tsx`        | Text input field               |
| Textarea    | `textarea.tsx`     | Multi-line text input          |
| InputGroup  | `input-group.tsx`  | Input with prefix/suffix       |
| Label       | `label.tsx`        | Form field label               |
| Field       | `field.tsx`        | Label + input + error wrapper  |
| Switch      | `switch.tsx`       | Toggle switch                  |
| Slider      | `slider.tsx`       | Range slider                   |
| Toggle      | `toggle.tsx`       | Toggle button                  |
| ToggleGroup | `toggle-group.tsx` | Group of toggle buttons        |

Custom Enter-to-commit handlers must check
`isImeConfirmingEnter(event.nativeEvent)` from
[`keyboard-utils.ts`](../../../src/lib/keyboard-utils.ts) before committing,
clearing input, closing suggestions, or blurring. It checks native composition
state and the Safari `keyCode === 229` fallback. Base UI's internal guards do not
protect application callbacks. Preserve ordinary Enter actions and blur commits.
For a Base UI combobox with a custom Enter handler, also call
`event.preventBaseUIHandler()` for that IME-confirming Enter only, so a
highlighted option is not selected by the internal handler.

### Overlays & Dialogs

| Component    | File                | Description                                                             |
| ------------ | ------------------- | ----------------------------------------------------------------------- |
| Dialog       | `dialog.tsx`        | Modal dialog                                                            |
| Sheet        | `sheet.tsx`         | Slide-out panel                                                         |
| Drawer       | `drawer.tsx`        | Mobile-friendly bottom drawer                                           |
| Popover      | `popover.tsx`       | Floating content panel                                                  |
| Tooltip      | `tooltip.tsx`       | Hover tooltip                                                           |
| ContextMenu  | `context-menu.tsx`  | Right-click menu; `ContextMenuButtonTrigger` supports button activation |
| DropdownMenu | `dropdown-menu.tsx` | Click-triggered menu                                                    |
| Alert        | `alert.tsx`         | Alert/notification banner                                               |
| Toaster      | `sonner.tsx`        | Sonner notifications styled with the app's typography and theme tokens  |

The shared `Toaster` uses Sonner's unstyled mode for app-owned presentation,
including popover surfaces, muted descriptions, and shared button variants.
Notification icons use Alert's 24px sizing and line-box-based optical alignment.
Sonner's dark-mode description rule still applies in unstyled mode, so only
that color needs an important override; close-button colors use Sonner's
supported CSS variables.
Sonner still manages positioning, stacking, announcements, and dismissal.
Pass `toastOptions.classNames` to override individual slots without replacing
the other defaults.

Context menus keep keyboard events inside the menu, preventing page shortcuts
such as image panning or Review decisions. Root menus retain focus on Left Arrow;
in submenus, Left Arrow still returns to the parent menu.
Horizontal rating menus retain Left/Right Arrow navigation between controls.
`DropdownMenuContent` accepts an optional `anchor`, matching context menus,
for stationary player-menu positioning above the seek bar.

### Navigation

| Component       | File                    | Description            |
| --------------- | ----------------------- | ---------------------- |
| Breadcrumb      | `breadcrumb.tsx`        | Navigation breadcrumbs |
| NavigationMenu  | `navigation-menu.tsx`   | Primary navigation     |
| BottomNavButton | `bottom-nav-button.tsx` | Mobile bottom nav item |

### Display

| Component | File           | Description               |
| --------- | -------------- | ------------------------- |
| Badge     | `badge.tsx`    | Small label/tag           |
| Heading   | `heading.tsx`  | Semantic headings (h1-h6) |
| Skeleton  | `skeleton.tsx` | Loading placeholder       |
| Spinner   | `spinner.tsx`  | Loading spinner           |

### Utilities

| Component   | File               | Description                           |
| ----------- | ------------------ | ------------------------------------- |
| TouchTarget | `touch-target.tsx` | Expands touch area for small elements |
| Item        | `item.tsx`         | Generic list item primitive           |

## Usage Pattern

Import directly from the component file:

```tsx
import { Button } from "@/components/ui-primitives/button";
import { Card, CardHeader, CardContent } from "@/components/ui-primitives/card";
```

## Customization

Components use Tailwind CSS and CSS variables for theming. Override styles via:

- `className` prop for one-off changes
- CSS variables in `src/styles.css` for global theme changes

Context and dropdown menus use the theme's primary color at 35% opacity for
dark-mode menu highlights, with primary foreground text.
Light-mode accents and destructive item colors remain unchanged.

Context menus, dropdown menus (including submenus), and sheets portal into
the current HTML fullscreen element when one is active, so file-viewer quick
actions, rating pickers, and tag sheets remain visible in native fullscreen.
Otherwise they use the default portal container.

## Adding New Primitives

Use the shadcn CLI to add components:

```bash
npx shadcn@latest add [component-name]
```

Components are installed to `src/components/ui-primitives/`.
