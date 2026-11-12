# File Viewer

> **Status**: Active pattern used throughout the codebase

## Overview

The file viewer displays individual files with type-specific media players, metadata, tags, and file actions. It's used on `/file/$fileId` and contextual routes like `/random-inbox/$fileId`, `/history/$fileId`, and remote page routes.

Review concludes on `/review/results`, separate from active `/review`. Finishing or ending Review redirects there; the summary mounts no Review decision handlers or shortcuts. Completion filmstrips open `/review/results/$direction/$fileId`, using the standard `FileDetail` and `useFileContextNavigation` surfaces. Each decision direction forms its own ordered viewer group from the current Review history; previous/next buttons, bracket keys, and image swipes remain within that group. Each filmstrip's heading links to the standard thumbnail gallery at `/review/results/$direction`, and the file viewer's parent breadcrumb returns there. Gallery and viewer share the session's direction-file-ID selector. No search entry or Hydrus page is created.

The shared Results layout requires a completed queue; starting a new review or clearing the queue redirects even an open group gallery or result viewer to `/review`. Results survive reloads while that completed session remains. Missing group membership within a completed review falls back to the standalone file route. Breadcrumbs show **Review results → action label → File**, with direction prefixes for duplicate group names. Browsing results does not change Review decisions.

## Key Features

- **Type-specific viewers** - Images, video, audio, deleted files, unsupported formats
- **Context navigation** - Prev/next within gallery context
- **File actions** - Trash, archive, download, open externally
- **Editable notes** - Add, edit, and delete Hydrus file notes when permission is available
- **Watch history** - Tracks viewed files (optional)
- **Floating footer** - Actions always accessible

## Components

### `FileDetail`

Main entry point. Fetches file metadata and renders the full detail view.

```tsx
import { FileDetail } from "@/components/file-detail/file-detail";

<FileDetail
  fileId={12345}
  prependActions={navActions} // Optional prev/next buttons
  trackLocalWatchHistory={true} // Whether to record in watch history
/>;
```

**Renders:**

- `FileViewer` - Media display
- `FilePageHeader` - Breadcrumb with file ID
- `FileStatusBadges` - Inbox/trash/archive status
- `ContentDetailsTable` / `FileInfoTable` - Metadata tables
- `InlineTagsList` - All tags for the file
- `FileNotesSection` - Hydrus notes with permission-gated editing controls
- `PageFloatingFooter` - Action buttons

### `FileViewer`

Routes to the appropriate viewer based on MIME type.

```tsx
import { FileViewer } from "@/components/file-detail/file-viewer";

<FileViewer data={fileMetadata} />;
```

**Type routing:**

| MIME prefix | Viewer                  |
| ----------- | ----------------------- |
| `image/*`   | `ImageViewer`           |
| `video/*`   | `VideoViewer`           |
| `audio/*`   | `AudioViewer`           |
| deleted     | `DeletedFileViewer`     |
| other       | `UnsupportedFileViewer` |

### Viewers

| Component               | Features                                                 |
| ----------------------- | -------------------------------------------------------- |
| `ImageViewer`           | Click to expand/collapse, checkerboard background option |
| `VideoViewer`           | Vidstack player with default controls                    |
| `AudioViewer`           | Vidstack audio player                                    |
| `DeletedFileViewer`     | Shows deletion info                                      |
| `UnsupportedFileViewer` | Download link for unknown types                          |

Media swipe cards use the same lifecycle as Review: the active card changes on release, while the actual outgoing card stays mounted and non-interactive until its exit finishes. Each card owns its transform state. The incoming preview accepts gestures while route metadata or media is loading; route updates are scheduled after the first paint rather than after animation completion.

Image and rendered-project previews reserve their metadata width and height before the media loads. This keeps the fitted image box and its image-only background visible and stable on a cold first swipe, rather than collapsing to zero size and popping into place after load. Audio thumbnails retain their native sizing; video previews keep their existing natural/fill behavior.

Expanded inline navigation passes its image sizing to both neighbor and active swipe previews. Their images and blurhash placeholders use metadata width capped to the viewer width, automatic aspect-ratio height, and the same minimum viewer height as the final image. They do not fit inside the outgoing image's height, so the incoming image keeps its size and vertical alignment through handoff. Collapsed and theater/fullscreen previews retain their contained sizing.

File pages, incoming cards/prefetches, and Review use the same `resizeInitialImage` and `initialPreviewQuality` preferences from `file-viewer-settings-store.ts`. They are shown under **Media viewer → Image quality**, separately from expanded-image/background settings, using the existing switch/slider fields. Resizing defaults to enabled and **Resized image quality** defaults to **95**, with numeric values displayed throughout the slider range.

With resizing enabled, supported static images/project renders larger than physical screen bounds start screen-sized regardless of encoded file size. Quality 40-99 is passed to Hydrus unchanged; 100 requests lossless WebP (`render_quality=101`). It affects only resized initial images, not detail checkpoints, raw originals, or existing full-size project rendering. Background cards and adjacent prefetching request the same initial URL and never prefetch checkpoints. Disabling resizing loads originals/full-size projects directly. Smaller images are not upscaled and animated originals keep their source. Gallery-grid choices are independent.

For eligible static images and rendered projects, the active viewer also starts with the optimized source. Original metadata dimensions remain the logical layout/zoom dimensions, regardless of the currently displayed bitmap resolution. Fit, 1x, panning bounds, and inline expansion therefore use the same geometry before and after a source upgrade.

The shared [useProgressiveImageSource](../../../src/hooks/use-progressive-image-source.ts) selects from ordered, stably keyed detail checkpoints followed by the original/full-size project render. Above 32 MiB estimated decoded size, the lossless WebP ladder uses bitmap budgets of **16, 32, 64, 128, 256, and 512 MiB** (`render_quality=101`, controlled by `IMAGE_DETAIL_RENDER_QUALITY`). This trigger governs detail checkpoints, not initial resizing. Dimensions preserve aspect ratio, round down within each budget, and remain within WebP's 16,383-pixel axis limit. There is no half-resolution ceiling. Skip levels adding less than 25% more pixels than the previous accepted source, or using more than 80% of the original's pixels. The original is always the final option, not an additional same-sized rendered checkpoint. Stable keys/URLs depend on dimensions and policy, not individual wheel ticks. The ladder is a set of available resolutions, never a mandatory download sequence. Lossless encoding preserves the resized/rendered pixels, not the original file or discarded resolution.

Theater/fullscreen zoom selects the first level satisfying original dimensions times scale times DPR (with one-pixel rounding tolerance), bypassing levels already outgrown. Review zoom away from Fit and expanded inline ("large") mode additionally request at least the first useful detail level even within the screen preview's budget. Initial expanded entry, navigation while expanded, and resizing expanded content use immediate detail selection. Images without useful checkpoints keep the direct-original upgrade. Review's O command always bypasses checkpoints. Idle viewing and theater/fullscreen Fit entry do not request extra detail.

Wheel/pinch updates zoom immediately but call `scheduleDetail` to wait for **150 ms without a meaningful scale change** before selecting and starting detail loading. The latest scale replaces earlier queued demand, including a return within the preview budget; no detached loading image is created during the wait. Panning, rerenders, and delayed duplicate scale notifications do not restart it. Explicit O, retry, 1x, keyboard zoom, and smart-zoom targets use immediate requests; explicit Fit clears queued work without fetching detail during its reset animation. The zoom badge's one-second visibility timeout is independent.

The current image remains visible until the requested level finishes loading and decoding. If new zoom input begins while an older request is in flight, a completed source handoff waits for the new quiet period; an already-outgrown decoded level is not installed on the way to a higher target. Browser work already started cannot be guaranteed to stop. Source handoff does not remount the transform wrapper or reset scale/pan, and Fit never downgrades a ready level. Higher settled demand cancels superseded work. Navigation/unmount clears queued and outstanding work and ignores late completions; Review also cancels unfinished detail on demotion. Failure retains the best displayed source and offers explicit retry without a repeated automatic retry loop. Optimized-preview failure still offers loading the original directly.

The shared [ImageDetailLoadingIndicator](../../../src/components/file-detail/viewers/image-detail-loading-indicator.tsx) shows an accessible, non-interactive pulsing inset outline on all four sides of the image viewport only when an actual detail request remains pending for 200 ms. Queued gesture demand does not start the indicator delay; this is separate from the 150 ms quiet period. Quick loads never display feedback. The delay resets when a new loading episode mounts, and its timer is canceled on completion, failure, or cancellation. Once visible, the outline disappears immediately when loading ends, with no minimum display duration. It uses the same 6px inset-ring treatment as Review's zoom outline, with the loading color and a transparent center. It is indeterminate, respects reduced motion, and is independent of menus and transforms. It appears only for the logical active image. Expanded inline mode waits until the outline is visible before measuring/intersecting the image area with the viewport between the header and footer, then updates on scroll/resize so all four edges remain visible without covering sidebars or page controls. There is no persistent Original control/status; Review retains its O override and error/retry notifications.

Image and rendered-project swipe previews use a 32x32 [BlurhashCanvas](../../../src/components/blurhash-canvas.tsx) underlay from metadata instead of downloading and stretching a thumbnail. The canvas fills the metadata-fitted image box without cropping its normalized blurhash coordinates. Review uses the same fitted underlay, following image zoom/pan, rather than also drawing a duplicate full-card blurhash. Missing blurhash leaves the configured fitted background; unknown metadata leaves the neutral viewport until metadata arrives, without requesting a thumbnail.

Pending blurhash canvases gently pulse between 100% and 95% brightness over two seconds without changing opacity. Only the canvas pulses, independently of the wrapper's reveal transition. Error fallbacks stay static; reduced motion disables the pulse.

Genuinely cold images reveal with a 100 ms opacity-only dissolve: the fitted blurhash sits over the image until decoding completes, then fades away and unmounts. [useBlurhashReveal](../../../src/hooks/use-blurhash-reveal.ts) shares source-keyed timing between Review and swipe previews. It checks the actual image element before first paint and omits the blurhash entirely for cached pixels, even while a repeated decode promise is pending. This prevents a prefetched image from flashing a blurhash and then snapping to the already-available bitmap. It also skips predecoded detail upgrades and source upgrades on an already displayed image element. No blur filter or main-image fade is applied; reduced-motion users get an immediate visual handoff. Timers are canceled on source change/unmount. The active swipe preview may outlive foreground readiness for the remaining dissolve so the handoff is not cut short; warm previews still release immediately. Decode failures restore the blurhash/background fallback with an error message above it.

Image-only backgrounds sit on the fitted placeholder while loading, then return to the main image after decode. Readiness is tracked per source, cached full images are checked when mounted, and late completions from replaced sources are ignored. A failed full source retains the blurhash/background with the existing unavailable message. Audio and video keep their single thumbnail/poster behavior; gallery thumbnails are unchanged.

Adjacent metadata remains observed, providing the blurhash as well as dimensions. Once metadata is available, adjacent image prefetching uses the exact same source selection as the upcoming card, including the optimized render URL instead of unnecessarily fetching a huge original. The former file-ID-only thumbnail warming is removed. No wider metadata window or unbounded visited-image cache is added.

An eligible progressive viewer also uses the existing active-preview path on first entry, so its initial blurhash can give way to the optimized image without preventing swipe navigation while loading. A display-quality upgrade does not change the media-swipe identity or produce a zoom-level badge.

**Stationary toolbars:** Image-viewer menus are viewport-anchored siblings of the swipe cards in inline, theater, and fullscreen modes. They stay mounted above active and retiring cards instead of translating, rotating, or scaling with an image. Ratings still move with the card, and audio/video player controls are unchanged. Fit and 1x stay disabled while the logically selected image is still showing a loading preview; background and mode controls remain available.

Zoom-level badges are enabled by explicit wheel, pinch, double-click, keyboard, or toolbar zoom actions for the current image, swipe card, and viewer mode. Automatic fitting on entry or image navigation stays silent, and feedback from the previous image is not carried onto its replacement.

Viewer navigation keeps Review's left/right sensitivities and horizontal elasticity. Horizontal tilt supplies a shallow downward arc around a virtual pivot 1.5 viewer-heights below the card's center; vertical pointer movement does not move the card after horizontal intent locks. Horizontal pivot travel is compensated to preserve pointer tracking, and the scale origin stays centered so incoming growth does not shift. Tilt progresses over the full exit distance, not the navigation threshold; outgoing cards continue rotating and descending to the end of the exit on the same native animation as their horizontal movement. Reduced motion disables the arc and tilt. Review uses horizontal-only rotation up to 12 degrees, reaching its maximum over `max(200px, deck width / 2)`. This preserves phone behavior while slowing rotation on wide decks; measured deck width reflects sidebars and immersive mode. Decision thresholds remain separate.

**Review transitions:** The visual deck renders the current card plus one next card, retaining outgoing cards only until their exits finish. All frames and filled backgrounds stay full-size and aligned; there are no depth offsets or progressively smaller card shells. Only media grows subtly from 98% to full size, using the file viewer's quadratic drag progress and 200 ms native reveal curve. Image backgrounds, controls, state badges, ratings, and decision overlays remain outside this cosmetic media transform. Filled image backgrounds are available even before the preview decodes. Media-ref cleanup removes scale from replaced loading containers so reused backgrounds cannot remain shrunk.

Normal Review uses the same `-mx-4 sm:-mx-6` page-margin breakout as file viewers; immersive Review spans the viewport width without a horizontal inset. Both modes use the compact direction counters beside the queue position in the existing progress row, with details available in their popovers. There is no separate overview row that appears after the first decision. Counters do not wrap, and the progress bar can shrink to fit.

The progress row also spans the full page/viewport width in both modes, with the same `px-4` internal padding rather than adding padding on top of the page gutters.

Normal Review's deck cancels the app shell's bottom padding with `-mb-4`, so its viewport meets the footer without a blank strip. Immersive Review keeps its full-viewport positioning.

Opaque exits use a 120 ms native transform animation with measured deck dimensions and rotation/shadow clearance. Entry and exit share the pointer-release timestamp, avoiding per-frame JavaScript transition updates and allowing another gesture before an exit finishes. Interrupted media promotion captures its current native scale without snapping. Retiring images/blurhashes preserve zoom/pan while interaction and pending detail work stop. The three-file metadata prefetch window is unchanged; `usePrefetchFileImage` warms the second upcoming initial image without rendering another card or fetching detail checkpoints. Decision bindings and footer actions are unchanged. Keyboard actions skip animations but use the frame-aligned scheduling below. Reduced motion uses full-size media with no growth or tilt and immediate exits.

Review keyboard decisions and Undo dispatch at most once per animation frame. Separate presses retain FIFO order; the next dispatch waits until the updated queue position/file selection commits, so delayed rendering cannot apply another decision to the previous card. Held repeats use the pages' 70 ms cadence without building a backlog; key release discards pending repeat events, while separate presses remain queued. No-op Undo reports that no selection change occurred, allowing following commands to proceed during active review. Completion concludes the review: shortcuts unregister, pending actions are discarded, and the Undo handler refuses to reopen results. Recorded history remains available for completion/result browsing. Blur, hidden tabs, disabling shortcuts, unmount, text-input focus, and open overlays also clear pending work. Theater toggle remains immediate and ignores repeat events during active review. This limits keyboard dispatch, not gesture/footer actions, network completion, or image decoding.

Review Undo also accepts **Ctrl+Z**, alongside Z and Backspace, through the same ordered keyboard queue. Native text-editing Undo and open overlays keep the shortcut; Ctrl+Shift+Z and composing input are not intercepted.

All Review decision entry points share a live queue-state check: only the currently active file can act. Keyboard/footer decisions, gestures, and Undo reject callbacks after completion, early ending, clearing, or advancing away from their source file—even before React rerenders. Completed reviews report gestures and Undo unavailable. Immersive mode is a UI preference and does not depend on file identity. Exiting-card animation cleanup remains allowed; recorded results remain intact.

Review's background control is shared by the deck and image cards, so cycling persists while advancing. When canvas fill and average color are selected, the stationary deck background follows the upcoming card during a drag and the selected card after release; cancellation restores the current color. Drag state is tied to its source file so a selection change or a late cancellation cannot paint a subsequent card's color. With image-only backgrounds, the deck and card shells remain neutral, while average color/checkerboard stays confined to the image and placeholder. Metadata comes from the existing query cache without widening the prefetch window.

Review rotation uses the centered CSS origin throughout dragging and exit. Horizontal exits finish at 12 degrees; vertical exits finish unrotated. Exit distances retain clearance for rotated bounds. File-viewer rotation and its lower-pivot arc are unchanged.

Review swipe intent uses the existing full-card overlay with 40%-opacity action background classes. Skip/Undo use fixed `bg-neutral-900/40` rather than a theme-dependent muted background. The icon, label, and background follow the same drag-progress opacity, captured on release and held throughout exit rather than jumping brighter. All action overlays use `text-primary-foreground`. The overlay is pointer-transparent and does not affect decision thresholds.

Review card frames use the same one-pixel inset ring, corner radius, and shadow as navigable file viewers, rather than a CSS border that reduces the content area.

Review's file-state overlay uses the existing `xs` badge size (28 px tall) to keep Inbox/Archived/Trashed status readable without obscuring as much of the image. Inbox/Archived badges use a 60%-opaque background while text and icons stay fully opaque; destructive status colors are unchanged.

Review status badges, ratings, and image controls use consistent corner offsets: 8 px on mobile and 12 px at `sm` and above. Their sizes and internal gaps are unchanged.

Review's image controls retain their original `Toggle` components and standard muted hover, focus, and pressed-state styling. Only their resting backgrounds use 60% opacity; icons stay fully opaque. Controls are always visible without a shared enclosing panel, and their actions and corner placement are unchanged.

At the first or last file, dragging toward a missing neighbor gives a softly capped rubber-band pull and settles back without navigation, threshold tint, or a toast. Reversing toward an available neighbor restores normal dragging immediately.

The underneath card scales from `1 - SWIPE_CARD_STACK_SCALE_STEP` to full size with a quadratic ease-in over the outgoing card's full exit distance, independently of the navigation threshold. It holds near its starting size longer, then accelerates toward full size. Pulling back reverses the growth. On release, entry scaling and outgoing movement share the same Web Animations timeline and exit easing; the entry keyframe applies the selected growth curve to the remaining scale change. Independent CSS `translate` and `scale` properties keep movement and growth compositor-eligible without interfering with each other.

The stationary viewer section owns its background color through `viewportStyle` in the shared media-swipe context. For images and rendered projects, it uses average color only when **Fill canvas with background** is enabled. With image-only backgrounds, the backing viewport stays neutral throughout dragging, loading, and growth; color/checkerboard remains confined to the fitted image and placeholder, avoiding a colored border around a smaller card. Audio's existing viewport-color behavior is unchanged.

When viewport color is enabled, it uses the upcoming target's metadata while dragging, the committed logical selection after release, and the current file when no swipe selection is active. Metadata is observed from the existing query cache with captured target metadata as a fallback. The full average color is used directly without mixing it with the page background, and stays in place through loading and growth, independent of retiring-card cleanup. Cancelling returns to the current selection's color, and a new target updates it. Checkerboard, solid, video, and missing-color metadata use the neutral viewer background. Both image viewport modes and the shared audio/video viewport apply the same style; preview media no longer renders a separate stationary backdrop or a backdrop-only mode.

Image-card backgrounds stay opaque throughout dragging, cancellation, and exit, including solid, average-color, and checkerboard fills and loading previews. Only the subtle tint follows Review's intent ramp: it starts at 40% of the saved directional threshold, increases linearly, and reaches its maximum at the threshold. Pulling back or cancelling removes the tint; boundaries and reduced motion suppress it. Retiring cards retain their intent state, while new cards and neighbor previews start untinted. Image-only backgrounds when canvas fill is disabled, the stationary swipe backdrop, and audio/video backgrounds are unchanged.

Tune media-only appearance in [swipe-card-constants.ts](../../../src/lib/swipe-card-constants.ts) without changing Review:

| Constant                       | Default | Meaning                                                                    |
| ------------------------------ | ------- | -------------------------------------------------------------------------- |
| `MEDIA_SWIPE_INTENT_START`     | `0.4`   | Fraction of the directional threshold where tint begins (0 to less than 1) |
| `MEDIA_SWIPE_TINT_MAX_OPACITY` | `0.05`  | Tint strength at the threshold (0 = off, 1 = fully opaque)                 |

Video fullscreen targets the persistent viewer container so retiring a player cannot close fullscreen. The active player's fullscreen state follows that container.

## Hooks

### `useFileContextNavigation`

Manages prev/next navigation within a gallery context.

```ts
const { navActions, shouldFallback, currentPosition, totalCount } =
  useFileContextNavigation({
    fileId,
    fileIds, // List from gallery context
    isLoading,
    isError,
    contextRoute, // e.g., "/inbox/$fileId"
    buildParams, // (id) => ({ fileId: String(id) })
  });
```

**Behavior:**

- Returns prev/next actions for floating footer
- Auto-redirects to `/file/$fileId` if context unavailable
- Tracks position in list (e.g., "3 of 50")

### `useFileActions`

Generates action buttons for a file.

```ts
const actionGroups = useFileActions(fileMetadata, {
  includeExternal: true, // Download, open in new tab
  includeThumbnail: false, // Thumbnail link
});
```

**Action groups:**

| Group      | Actions                             |
| ---------- | ----------------------------------- |
| Navigation | Open, Open in new tab               |
| Management | Trash/Undelete, Archive/Unarchive   |
| External   | Download, Open file, Open thumbnail |

### Shared file-management operations

[`file-management-operations.ts`](../../../src/lib/file-management-operations.ts)
defines explicit `archive`, `unarchive`, `trash`, and `untrash` operations,
known-state change detection, and availability reasons. These operations have
no labels, icons, input bindings, or Review workflow dependencies.
Operation/state mappings and availability dispatch use exhaustive switches:
adding a variant requires an explicit implementation rather than falling
through to another operation's behavior. Unknown metadata remains an explicit
state, distinct from an unsupported operation.

[`useFileManagementOperations`](../../../src/hooks/use-file-management-operations.ts)
is their React execution adapter. Both `useFileActions` and the Review deck use
the same permission, permanent-deletion, and per-file pending checks. The hook
reuses the existing Hydrus mutation hooks, including their cache updates and
source-scoped trash hiding. Mount an executor at the owning surface, not one
per configurable button; resolving an operation itself requires no hooks.
Thumbnail menu command hooks live inside the existing popup portal, so closed
items mount no action mutations or pending-state subscriptions. This extraction
adds no rating/tag queries or mutations to thumbnails.

The executor binds a live metadata reader at its owning surface, just like
ratings. Calls pass intent and identity, not a render-time metadata snapshot:

```ts
const management = useFileManagementOperations(getCachedSingleFileMetadata);
management.execute("archive", 42);
```

Availability and execution read the selected source's current cache data on
every call, including retained callbacks. File-detail and Review use their own
single-file query; gallery menus and Review filmstrips read their own infinite
metadata query through item context. No other view's cache is required or
consulted, and a reader returning a different file throws a programming error.
Readers add no fetching, subscriptions, or age/invalidation-based refusal rules.
The pure resolver still accepts snapshots for deterministic rule tests.

For example, `execute("archive", 42)` returns `unchanged` when the selected
source currently says `is_inbox: false`; it never becomes Unarchive. If a local
Unarchive completes, the same retained Archive callback reads the updated inbox
state and dispatches Archive rather than skipping it based on an old snapshot.
The default menu independently chooses
Archive or Unarchive from the file's inbox state, preserving its adaptive labels
and order. Unavailable menu actions retain a reason in their `title`.

All four operations are explicit setters: missing prior-state metadata permits
best-effort execution, but does not count as a known state change or a known
permanent deletion. Invalid IDs, unresolved/missing management permission,
known permanent deletion, or another pending operation on the same file refuse
dispatch. Pending state comes from the query client's existing management
mutations, keyed by file across Archive/Unarchive/Trash/Untrash. Different
executors share this guard, including numeric-ID batch requests and events
before React re-renders. Different files and rating operations remain independent.
Closing or unmounting a menu does not release an outstanding request's lock;
reopening observes it until success or failure.
No new API-version gate is introduced for these existing endpoints.

Scratchpad and view-stat actions remain independent of the four-operation
management guard. Scratchpad retains its own pending indicator; the two view-stat
clear actions share a separate per-file guard across popup lifetimes.
Scratchpad completion uses the mutation promise so its success toast,
navigation action, and optional source hiding still run after the menu closes.

Scratchpad execution lives in
[`useFileScratchpadOperation`](../../../src/hooks/use-file-scratchpad-operation.ts),
with availability rules in
[`file-scratchpad-operation.ts`](../../../src/lib/file-scratchpad-operation.ts).
The owning surface mounts one executor and calls `getAvailability(fileId)`,
`execute(fileId)`, and `isPending(fileId)`. No file metadata is required.
It checks numeric identity, Manage Pages permission, the existing minimum API
version, and same-file pending requests (including numeric-ID batches).
Availability is rechecked at dispatch, so two events before a render cannot
submit the same file twice. Different files and operation families remain
independent. Unavailable menu actions retain their reason.

The existing page mutation still owns scratchpad discovery/creation, its
not-found recovery, and page-query invalidation. The executor reports refusal
and failure through shared feedback and returns a completion result containing
the destination `pageKey` on success. Menu presentation consumes that result
to perform its existing optional source hiding and success toast/navigation.
No router, source-view policy, recovery controller, or session tracking is added
to scratchpad execution.

`execute` immediately returns `unchanged`, `unavailable`, or `dispatched`.
Only `dispatched` includes a completion promise, which resolves to `succeeded`
after mutation success or `failed` with the original error. Success acknowledges
the request, not a proven state transition when prior metadata was unknown.
Refusals and failures
are notified explicitly through shared helpers in
[`file-operation-feedback.ts`](../../../src/lib/file-operation-feedback.ts).
Normal execution automatically reports refusals and request failures; Review
Undo reports an unavailable rating preflight directly from that result without
calling execution again just to display a toast. Feedback does not dispatch
operations or change history. Mutation completion clears pending state on either
outcome; no controller-owned lock, queue, or automatic retry is introduced.
There is no atomic multi-operation execution or generic undo.

Review still animates, hides according to its Review options, records history,
and advances without waiting for mutation completion, including unchanged or
refused decisions. A failed request reports an error without automatically
reversing advancement or local hiding. History records whether the file
operation was dispatched, so unchanged/refused operations are not reversed.
Prior file state for history is read from the same live single-file source at
decision time rather than from the rendered card's snapshot.
Undo uses the same executor for Unarchive/Untrash; if it is unavailable (for
example while the forward request is pending), history remains intact for retry.
Older session history without the optional dispatch marker keeps its previous
coarse-state undo interpretation; no persistence migration or version bump is
needed.

### Shared note operations

[`file-note-operations.ts`](../../../src/lib/file-note-operations.ts) defines
explicit `save` and `delete` operations. Save carries a name/content and optional
`previousName`: omitted means Add, unchanged name means Edit, and a different name
means Rename. Validation trims the destination name but preserves note content.
It checks identity, Edit File Notes permission, required fields, current name
collisions, a deleted source note, unchanged saves/deletes, and pending requests.

[`useFileNoteOperations`](../../../src/hooks/use-file-note-operations.ts) binds
the owning view's live metadata reader. File detail mounts one executor and
passes it to all note rows/editors. Both availability and execution read current
metadata, so a retained editor cannot skip a save or overwrite an Add/Rename
destination based on an outdated rendered name list. Add/Rename require loaded
file metadata for collision checks. A loaded file without a notes field still
means no notes; same-name Save and explicit Delete can run best-effort without
metadata.

Save and Delete share query-client pending checks by numeric file ID and note
name, including raw multi-note deletes. Rename locks both original and
destination names while either request is outstanding; unrelated names/files
remain independent. Reopening a surface observes the same pending request.
The existing mutation hooks still own Hydrus requests and cache updates.

Note feedback intentionally remains surface-owned: the executor returns
field-specific unavailable results and completion outcomes rather than showing
automatic toasts. The editor keeps drafts, inline name/content errors, and
close-on-success behavior. Delete failures use shared failure feedback; save
failures after an editor unmounts also use that feedback instead of disappearing.
No error-suppression flags, retry controller, or session tracking are added.

Rename remains non-atomic: save the destination, then delete the old name.
After the first request succeeds, its saved note is reflected in the cache.
If deleting the old name fails, the completion fails with an explicit
“saved new name, could not delete old name” message, both notes remain visible,
and the editor stays open. It is not reported as full success or automatically
replayed.

### Shared file-tag operations

Review's configured tag edits and tag Undo use
[`useFileTagOperations`](../../../src/hooks/use-file-tag-operations.ts), reading
the current single-file source and preserving one batch request per decision.
Tag execution shares permission/service validation, state checks, pending
coordination, and failure feedback; Review retains immediate advancement and
history. Unknown tag metadata permits an explicit write without a fabricated
Undo entry. Unavailable tag inverses keep history intact before dispatching any
file inverse. See [Tags System](./tags-system.md#shared-file-tag-operations) for
the operation contracts and optimistic rollback behavior.

### Shared rating operations

[`file-rating-operations.ts`](../../../src/lib/file-rating-operations.ts) defines
explicit `set` requests and relative `adjust` requests for increment/decrement
services. Both resolve to one absolute set-rating write. Favourite is simply
`{ type: "set", serviceKey, value: true }`, not a separate operation family.
Like/Dislike values are boolean/null; numerical values are null or safe integers
within the service's minimum/maximum; counts are nonnegative safe integers.
Rating-value validation is also used by Review's configuration validation.

[`useFileRatingOperations`](../../../src/hooks/use-file-rating-operations.ts)
binds a live metadata reader at the owning surface and exposes
`getAvailability(operation, fileId)`, `execute(operation, fileId)`, and
`isPending(serviceKey, fileId)`:

```ts
const ratings = useFileRatingOperations(getCachedSingleFileMetadata);
ratings.execute({ type: "set", serviceKey: "stars", value: 4 }, 42);
ratings.execute({ type: "adjust", serviceKey: "count", delta: -1 }, 42);
```

The reader receives the query client and requested file ID. Current file-detail
and Review surfaces use
[`getCachedSingleFileMetadata`](../../../src/integrations/hydrus-api/queries/file-metadata-cache.ts)
to read their own single-file query. A gallery owner can bind a reader for its
own batch/infinite query; thumbnail actions still pass only intent and file ID.
No detail-page cache or another view is a prerequisite.

Both availability and execution invoke the reader at call time, including when
an older callback is retained. Readers must access current cache data, not close
over a render's metadata. Consecutive count increments therefore read `3`, then
`4`, and write `4`, then `5`; prior values for restoration come from the same
live read. Rollback is also observed by the next action. The pure resolver still
accepts explicit snapshots for deterministic validation and calculation.

This is source ownership, not a cache-wide timestamp ranking or a new freshness
gate. Cache age/invalidation does not itself block an action, and unrelated
cache copies are not consulted. The reader performs no fetching or subscription.
If the selected source has no metadata, absolute sets keep the existing
best-effort behavior with an unknown prior value; the existing requirement for
a known count before a relative adjustment is unchanged.

The resolver checks rating permission, service query state, service existence
and type, read-only settings, pending writes, and both requested/current values.
Matching explicit sets and decrements at zero are `unchanged`, never toggles.
Missing metadata permits a best-effort absolute set without inventing a prior
value; relative adjustments require known ratings. A known unrated count is
zero, whereas an absent ratings map is unknown.

Management and ratings share the result contracts in
[`file-operation-results.ts`](../../../src/lib/file-operation-results.ts), not
their state rules. Rating pending state comes from the query client's mutation
cache and is shared across executor instances, including pre-render events.
It is scoped to file **and service**, allowing other services/files and Archive
to run concurrently. Each viewer/picker mounts one executor, not one per rating
control. Raw services queries are reused without rating-SVG prefetching.
Gallery thumbnails gain no rating executors or new UI in this slice.

All existing rating writes in file-detail controls, Review's picker, Review
bindings, and Review restoration use this executor. UI toggle gestures remain
surface-owned: for example, the Review picker may translate a click on an
existing Like into an explicit null set, while a configured Favourite always
sets true. Persisted Review bindings/profiles are unchanged.

`useSetRatingMutation` retains optimistic updates and now rolls back the failed
rating field across metadata cache shapes, preserving concurrent edits to other
services and refusing to overwrite a newer different value. Unknown metadata
remains unknown after rollback. Read-only raw mutations reject explicitly.
Refusals/failures are notified and dispatch is distinct from server completion.
Review still advances immediately and records attempted history, not proof of
server success. Undo checks rating availability before reversing any file
operation or popping history; a pending/unavailable restoration leaves history
intact for retry. Multiple inverse requests are not atomic.

## Data Flow

```
fileId (prop)
    │
    ▼
useGetSingleFileMetadata() → FileMetadata
    │
    ├─► FileViewer → type-specific viewer
    │
    ├─► FileStatusBadges → inbox/trash status
    │
    ├─► Metadata tables → file info
    │
    ├─► InlineTagsList → tags
    │
    ├─► FileNotesSection → view and edit notes
    └─► useFileActions() → action buttons
            │
            ▼
        PageFloatingFooter
```

## Settings

Stored in `stores/file-viewer-settings-store.ts`:

| Setting                 | Type                                         | Description                                   |
| ----------------------- | -------------------------------------------- | --------------------------------------------- |
| `startExpanded`         | boolean                                      | Images start in expanded mode                 |
| `imageBackground`       | `"solid"` \| `"checkerboard"` \| `"average"` | Background for images (including transparent) |
| `fillCanvasBackground`  | boolean                                      | Fill canvas with background color             |
| `resizeInitialImage`    | boolean                                      | Resize oversized initial images to the screen |
| `initialPreviewQuality` | number                                       | Resized image quality 40-100; default 95      |
| `videoStartExpanded`    | boolean                                      | Videos start expanded                         |
| `mediaAutoPlay`         | boolean                                      | Video/audio start automatically               |
| `mediaStartWithSound`   | boolean                                      | Video/audio start with sound                  |
| `notesOpenExpanded`     | boolean                                      | Long notes open expanded                      |

## Watch History

When `trackLocalWatchHistory={true}` and history is enabled globally:

- File ID added to history on mount
- Stored in `stores/watch-history-store.ts`
- Displayed on `/history` page

## Related Files

| File                             | Purpose                             |
| -------------------------------- | ----------------------------------- |
| `file-detail.tsx`                | Main container with metadata layout |
| `file-viewer.tsx`                | MIME-based viewer router            |
| `viewers/*.tsx`                  | Type-specific media players         |
| `file-page-header.tsx`           | Breadcrumb header                   |
| `file-notes-section.tsx`         | Notes display and editing controls  |
| `file-status-badges.tsx`         | Status indicators                   |
| `use-file-context-navigation.ts` | Prev/next navigation                |
| `use-file-actions.tsx`           | Action button generation            |
