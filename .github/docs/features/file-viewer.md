# File Viewer

> **Status**: Active pattern used throughout the codebase

## Overview

The file viewer displays individual files with type-specific media players, metadata, tags, and file actions. It's used on `/file/$fileId` and contextual routes like `/random-inbox/$fileId`, `/history/$fileId`, and remote page routes.

Review concludes on `/review/results`, separate from active `/review`. Finishing or ending Review redirects there; the summary mounts no Review decision handlers or shortcuts. Completion filmstrips open `/review/results/$direction/$fileId`, using the standard `FileDetail` and `useFileContextNavigation` surfaces. Each decision direction forms its own ordered viewer group from the current Review history; previous/next buttons, bracket keys, and image swipes remain within that group. Each filmstrip's heading links to the standard thumbnail gallery at `/review/results/$direction`, and the file viewer's parent breadcrumb returns there. Gallery and viewer share the session's direction-file-ID selector. No search entry or Hydrus page is created.

The results summary uses a container-aware grid: four action counts switch
between four columns and a balanced two-by-two layout, never three plus one.
Undo-bound directions remain excluded, and a single visible action is centered.
Three visible actions stay on one row. The count group stays compact and
centered instead of spreading its columns across the available width.

The shared Results layout requires a completed queue; starting a new review or clearing the queue redirects even an open group gallery or result viewer to `/review`. Results survive reloads while that completed session remains. Missing group membership within a completed review falls back to the standalone file route. Breadcrumbs show **Review results → action label → File**, with direction prefixes for duplicate group names. Browsing results does not change Review decisions.

## Key Features

- **Type-specific viewers** - Images, video, audio, deleted files, unsupported formats
- **Media code splitting** - The common inline image viewer loads eagerly with the
  file route. Video and audio implementations (`VideoViewer`, `AudioViewer`,
  `ReviewMediaPlayer`, and `FileQuickActionsPlayerTooltip`) load lazily only when
  rendering video or audio. `file-viewer-skeleton.tsx` and
  `audio-viewer-preview.tsx` stay independent of Video.js.
- **Context navigation** - Prev/next within gallery context
- **File actions** - Trash, archive, download, open externally
- **Editable notes** - Add, edit, and delete Hydrus file notes when permission is available
- **Watch history** - Tracks viewed files (optional)
- **Floating footer** - Actions always accessible
- **File-state overlay** - Non-interactive inbox and trash icons float at the
  viewer's top left, opposite ratings, using the same filled icons as thumbnails.
  When both exist, they share one row and a subtle translucent background.
  Permanently deleted files show a deletion icon instead of trash. These
  indicators follow the current file in inline, theater, and fullscreen views;
  archived files have no state icon. Review cards reuse this grouped overlay
  in both standard and immersive views.
- **Quick actions** - The configured thumbnail quick actions also appear in
  a lightning-button menu beside the image background and
  display-mode controls (inline, theater, and fullscreen). **Open details** and
  **Hide from view** are omitted. Rating presets/pickers, quick tags, and other
  applicable actions reuse thumbnail permissions, pending state, and feedback.
  No lightning button is shown when no applicable quick actions are configured.
  Unsupported actions are listed in `UNSUPPORTED_FILE_DETAIL_ACTIONS` in
  `file-detail-quick-actions.tsx` and filtered from the configured buttons.
  The page footer's **More** menu is unchanged.
  **Show file tags** opens the existing right tags sidebar in inline mode
  (including its mobile drawer), and opens that sidebar's mobile drawer in
  theater or fullscreen mode, even at desktop widths.
  Active Review images use the same menu beside their background/theater
  controls. Review supports **Open details**, linking to the current file's
  standalone details page; only **Hide from view** is omitted, as listed in
  `review-quick-actions.tsx`. These actions do not
  advance Review, record decisions, or enter its Undo history. Subsequent swipes
  use the updated metadata; an archive swipe after a quick archive behaves like
  any already-archived file, and undoing that swipe does not undo the quick
  archive. Menus and sidebar drawers pause Review and image keyboard shortcuts.
  Review also uses its existing tags sidebar normally and its mobile drawer in
  theater mode. The immersive Review surface forms a stacking context above the
  app footer and below modal overlays, keeping the footer behind the image and
  its progress and image controls behind the drawer.
  Execution and menu presentation come from `components/file-actions/`, with
  the single-file cache reader supplied by file details. There is no dependency
  on thumbnail components, gallery context, or thumbnail click settings.
  Video and audio players in both file details and active Review cards also
  expose this menu in Video.js's controls, with matching player
  styling. Player controls stay visible while the menu is open; closing or
  unmounting the menu restores normal auto-hide behavior.
  The Quick actions button uses the same styled tooltip as Settings. Player
  controls and tooltips use the app font.
  Player tooltip shortcuts use the shared `Kbd` keycap. Video.js controls when
  the shared `Spinner` appears for buffering; reduced motion keeps it still.
  Video and audio seek and volume sliders match the app slider's rounded track, primary fill, and
  white, primary-bordered thumb. The video seek track stays charcoal in both app
  themes, with a lighter gray for buffered playback. Slider colors live in the
  Compat theme (`components/videojs/styles/themes/compat.css`); `--media-accent-color`
  overrides the app primary for fills and thumb borders. Video.js still handles seeking, buffered ranges,
  chapters, and time previews.
  Player menus anchor to a stationary wrapper so button hover scaling does not
  nudge the popup when it opens.
  Button-triggered quick actions use a dropdown root, not a context-menu root,
  so the modal backdrop leaves the trigger uncovered during held clicks.
  Video players share the same layout and initial sizing preference. Desktop
  Theater remains beside Settings; Fit/Natural size is in Settings. The video
  sizing toggle uses Tabler's Resize icon for **Fit to viewer** and 1x for
  **Use natural size**, with matching accessible labels and tooltips. Fit may upscale
  small videos; Natural size avoids upscaling. Both keep the whole video visible.
  The Fit/Natural size toggle appears only when fitting can enlarge the video:
  the player container must be wider and taller than its natural dimensions.
  It stays hidden while dimensions are unknown and updates on container resizing,
  including theater/fullscreen changes, without changing the sizing preference.
  Custom controls use native button clicks, including touch, keyboard, and
  assistive activation.
  Custom theater labels and tooltips describe the next action: **Enter/Exit
  theater mode**. Compact sizing-menu items use **Enter/Exit fullscreen** and
  **Enter/Exit picture-in-picture** for their visible and accessible labels.
  Video.js's native fullscreen/PiP controls retain their default labels
  and tooltips. Compat's control styling is retained, with hyAway's layout
  integration: Quick actions, Theater, and Settings appear in that order on
  video and audio players. Quick actions opens above the seek bar, like Settings, while
  retaining its stationary anchor and control-visibility lock. Theater stays
  visible beside Settings. Fit/Natural size, fullscreen, PiP, and supported
  casting are actions in the Settings overflow menu, reusing native player
  availability checks and menu keyboard/focus behavior.
  Settings uses the app's Base UI dropdown-menu primitives for its popup,
  submenus, radio items, and actions. Video.js option hooks still supply labels,
  availability, selected values, and updates. Arrow keys navigate within Settings;
  Tab and Shift+Tab leave the menu, including from a submenu. The menu portals into fullscreen
  when needed and locks player controls visible while open.
  The default control row is retained, leaving ratings and file-state badges at their original
  top-corner positions. The duplicate player title is omitted
  because the file page already supplies its heading. Controls remain available
  before playback starts.
  The video player's outer frame has square corners to fill the viewer.
  Video and audio controls, settings menus, and feedback indicators use Tabler icons,
  with filled variants wherever Tabler provides them.
  Video and audio controls, including the error dialog's Close action, render
  the app Button with player contrast and focus styles. Touch-capable devices
  reserve at least 44 by 44 CSS pixels per player button; the video toolbar can
  wrap rather than overlap neighboring controls.
  Playback, volume, seeking, captions, speed, settings, and supported remote
  playback use Video.js's Compat skin behavior. Video players include
  `@videojs/google-cast` with Google's default receiver, the unchanged source
  URL, and an explicit Hydrus MIME type. The receiver must be able to access
  the Hydrus endpoint. AirPlay uses browser capabilities. No analytics SDK is installed.
  In Chromium, Cast remains a full-width, disabled menu row when the SDK finds no
  receivers (`NO_DEVICES_AVAILABLE`); it hides on unsupported browsers.
  Vidstack's audio boost, caption-style/accessibility menus, and swipe-to-scrub
  are intentionally not recreated. Review disables playback and double-tap
  gestures so card swipes keep working, but touch taps still toggle the player
  controls after they auto-hide. Standard players retain Video.js's gestures and hotkeys.
  Audio retains its audio-specific controls and visible volume; speed and
  fullscreen move into Settings. Review players include a theater toggle to expand/collapse Review;
  it exits native fullscreen first when necessary. Exiting and inactive Review
  cards do not expose these controls. Tags use the mobile sidebar drawer in
  video theater/native fullscreen and immersive Review.
  Review audio cards reuse File Details' `AudioPlayerLayout`: centered thumbnail
  artwork, the selected image/canvas background, and bottom-aligned audio
  controls revealed when playback is ready. On player containers below 32rem (512px
  at the default root font size), a centered
  row below the artwork contains the ten-second rewind, Play/Pause, and ten-second
  forward buttons. Wider containers retain the original inline playback row.
  The narrow controls panel spans the card's full width and touches the bottom edge;
  artwork retains its padding. Narrow players show a single
  elapsed/remaining-time toggle so long durations do not wrap the action row.
  The bottom row contains time, volume, Quick actions, Theater, and Settings below
  the seek bar, without duplicate visible playback buttons. Standalone audio skins retain
  their original inline controls. Inactive audio cards show the same
  artwork and background without mounting a player or interactive controls.
  Their invisible control placeholder uses the same playback-button, seek-bar,
  and bottom-row dimensions, reserving the active card's control space so artwork
  does not resize when an audio card becomes active.
  The control-panel background stays visible on preview and loading cards;
  only its interactive content fades in once playback is ready.
  File Details' neighbor and active-loading audio swipe previews reuse this same
  non-playing preview, including its control footprint and background.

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

File images update ahead of the heavier metadata, ratings, notes, and inline-tag
rendering on first entry as well as during navigation. Details initially show the
shared metadata skeleton and catch up after a paint opportunity, in a background
React transition; previous-file details
are marked busy and inert until then, preventing actions on stale data.
The image and footer actions always use the current file. The tags sidebar does
not mount its metadata query or tag preparation while closed; visible content
also catches up in a deferred render with stale tags inert. The sidebar portal
remains registered while closed so its trigger stays available. This schedules
secondary rendering later even when route navigation is already a transition,
without delaying the media request or waiting for the
image to load/decode; the metadata endpoint still returns one complete payload.
The shared `useAfterPaintValue` hook waits two animation frames and cancels
superseded/unmounted work, so rapid navigation skips intermediate detail renders.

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

File viewers and their loading skeleton fill the available height between the
header and footer, without reserving a bottom gap for the metadata separator.
Expanded inline images use that same available height as their minimum height.

Theater/fullscreen images use metadata dimensions to fit and center each newly
selected file before its bitmap loads, including previous/next keyboard
navigation. They do not inherit the previous image's geometry while loading.
When metadata dimensions are unavailable, fitting waits for the image load.

### Viewers

| Component               | Features                                                         |
| ----------------------- | ---------------------------------------------------------------- |
| `ImageViewer`           | Click to expand/collapse, checkerboard background option         |
| `VideoViewer`           | Video.js Compat skin with sizing, theater, and quick actions     |
| `AudioViewer`           | Video.js audio player with inline, theater, and fullscreen modes |
| `DeletedFileViewer`     | Shows deletion info                                              |
| `UnsupportedFileViewer` | Download link for unknown types                                  |

### Video.js setup and maintenance

`@videojs/react` supplies progressive native video/audio playback. Media URLs
remain the authenticated Hydrus URLs from `useFullFileIdUrl`; native media
events retain active-card readiness and network/source-error session recovery.
Browser codec support still determines which containers can play, including
QuickTime and Matroska files. Native `src` avoids Vidstack's MIME whitelist.
No explicit caption, chapter, or storyboard tracks are supplied by the app.
WebVTT tracks can be children of `Video`; the Compat skin discovers them.

The Shadcn registry installs **Video.js's Compat skin source**, not shadcn/ui
styling. Files under `components/videojs/` are owned locally; package updates
do not update this source. The audio preset adds the fullscreen feature so
Review can fullscreen the artwork and controls together. File details use
their persistent outer swipe boundary for fullscreen, including the video
button, F shortcut, and double-tap gesture. This preserves fullscreen across
file and media-type navigation. Theater exits fullscreen before changing mode.
Where container fullscreen is unavailable, controls fall back to Video.js's
native media fullscreen behavior rather than offering a broken outer-root action.
Review videos also use their swipe deck as the fullscreen target when supported,
so the moving card, action overlay, and next card stay visible during a swipe.
Settings menus and app menus pause global navigation/Review shortcuts.

To reproduce the original source installation:

```sh
npx @videojs/cli agents init --framework react --project existing --method shadcn --preset video --skin compat --media html5-video --extensions none --source-url demo --package-manager pnpm --template vite --styling tailwind
pnpm exec shadcn registry add @videojs=https://shadcn.videojs.org/r/react/compat/{name}.json
pnpm exec shadcn add @videojs/video @videojs/audio --yes
pnpm add @videojs/google-cast@10.6.0 --save-exact
```

Use the installed package's `docs/llms.txt` for matching documentation. The
registry tracks its current release: checkpoint changes before reinstalling,
review its dependency requirements, and preserve local controls, bottom-row
layout, and app-menu integration. Do not overwrite the
customized source without reviewing changes. The approved pnpm release-age
exception applies only to the listed Video.js **10.6.0** packages; other versions
and packages retain the repository's normal policy.

Media swipe cards use the same lifecycle as Review: the active card changes on release, while the actual outgoing card stays mounted and non-interactive until its exit finishes. Each card owns its transform state. The incoming preview accepts gestures while route metadata or media is loading; route updates are scheduled after the first paint rather than after animation completion.

Image and rendered-project previews reserve their metadata width and height before the media loads. This keeps the fitted image box and its image-only background visible and stable on a cold first swipe, rather than collapsing to zero size and popping into place after load. Audio thumbnails retain their native sizing; video blurhash previews match the player's natural/fill sizing and aspect ratio, with black letterboxing.

Expanded inline navigation passes its image sizing to both neighbor and active swipe previews. Their images and blurhash placeholders use metadata width capped to the viewer width, automatic aspect-ratio height, and the same minimum viewer height as the final image. They do not fit inside the outgoing image's height, so the incoming image keeps its size and vertical alignment through handoff. Collapsed and theater/fullscreen previews retain their contained sizing.

File pages, incoming cards/prefetches, and Review use the same `resizeInitialImage` and `initialPreviewQuality` preferences from `file-viewer-settings-store.ts`. They are shown under **Media viewer → Image → Preview loading**, after background settings, using the existing switch/slider fields. Expanded-image and video preferences are under **Display**; Review instead shows its theater mode there. Resizing defaults to enabled and **Resized image quality** defaults to **95**, with numeric values displayed throughout the slider range.

With resizing enabled, supported static images/project renders larger than physical screen bounds start screen-sized regardless of encoded file size. Quality 40-99 is passed to Hydrus unchanged; 100 requests lossless WebP (`render_quality=101`). It affects only resized initial images, not detail checkpoints, raw originals, or existing full-size project rendering. Background cards and adjacent prefetching request the same initial URL and never prefetch checkpoints. Disabling resizing loads originals/full-size projects directly. Smaller images are not upscaled and animated originals keep their source. Gallery-grid choices are independent.

For eligible static images and rendered projects, the active viewer also starts with the optimized source. Original metadata dimensions remain the logical layout/zoom dimensions, regardless of the currently displayed bitmap resolution. Fit, 1x, panning bounds, and inline expansion therefore use the same geometry before and after a source upgrade.

File pages and Review can start from complete metadata already loaded by a gallery while the single-file request refreshes it. Opening a gallery thumbnail seeds that file directly from the known metadata object; subsequent navigation makes a bounded nearby file-ID lookup in existing gallery caches and fetches on a miss, without a full-gallery scan. Basic media fields select the image/render URL and reserve geometry; tags, notes, and ratings are not needed to construct that URL. When those media fields are unchanged, the fresh response keeps the same image source and loaded bitmap. Existing single-file metadata takes precedence, and refresh failures remain explicit errors.

The shared [useProgressiveImageSource](../../../src/hooks/use-progressive-image-source.ts) selects from ordered, stably keyed detail checkpoints followed by the original/full-size project render. Above 32 MiB estimated decoded size, the lossless WebP ladder uses bitmap budgets of **16, 32, 64, 128, 256, and 512 MiB** (`render_quality=101`, controlled by `IMAGE_DETAIL_RENDER_QUALITY`). This trigger governs detail checkpoints, not initial resizing. Dimensions preserve aspect ratio, round down within each budget, and remain within WebP's 16,383-pixel axis limit. There is no half-resolution ceiling. Skip levels adding less than 25% more pixels than the previous accepted source, or using more than 80% of the original's pixels. The original is always the final option, not an additional same-sized rendered checkpoint. Stable keys/URLs depend on dimensions and policy, not individual wheel ticks. The ladder is a set of available resolutions, never a mandatory download sequence. Lossless encoding preserves the resized/rendered pixels, not the original file or discarded resolution.

Theater/fullscreen zoom selects the first level satisfying original dimensions times scale times DPR (with one-pixel rounding tolerance), bypassing levels already outgrown. Review zoom away from Fit and expanded inline ("large") mode additionally request at least the first useful detail level even within the screen preview's budget. Initial expanded entry, navigation while expanded, and resizing expanded content use immediate detail selection. Images without useful checkpoints keep the direct-original upgrade. Review's O command always bypasses checkpoints. Idle viewing and theater/fullscreen Fit entry do not request extra detail.

Wheel/pinch updates zoom immediately but call `scheduleDetail` to wait for **150 ms without a meaningful scale change** before selecting and starting detail loading. The latest scale replaces earlier queued demand, including a return within the preview budget; no detached loading image is created during the wait. Panning, rerenders, and delayed duplicate scale notifications do not restart it. Explicit O, retry, 1x, keyboard zoom, and smart-zoom targets use immediate requests; explicit Fit clears queued work without fetching detail during its reset animation. The zoom badge's one-second visibility timeout is independent.

The current image remains visible until the requested level finishes loading and decoding. If new zoom input begins while an older request is in flight, a completed source handoff waits for the new quiet period; an already-outgrown decoded level is not installed on the way to a higher target. Browser work already started cannot be guaranteed to stop. Source handoff does not remount the transform wrapper or reset scale/pan, and Fit never downgrades a ready level. Higher settled demand cancels superseded work. Navigation/unmount clears queued and outstanding work and ignores late completions; Review also cancels unfinished detail on demotion. Failure retains the best displayed source and offers explicit retry without a repeated automatic retry loop. Optimized-preview failure still offers loading the original directly.

The shared [ImageDetailLoadingIndicator](../../../src/components/file-detail/viewers/image-detail-loading-indicator.tsx) shows an accessible, non-interactive pulsing inset outline on all four sides of the image viewport only when an actual detail request remains pending for 200 ms. Queued gesture demand does not start the indicator delay; this is separate from the 150 ms quiet period. Quick loads never display feedback. The delay resets when a new loading episode mounts, and its timer is canceled on completion, failure, or cancellation. Once visible, the outline disappears immediately when loading ends, with no minimum display duration. It uses the same 6px inset-ring treatment as Review's zoom outline, with the loading color and a transparent center. It is indeterminate, respects reduced motion, and is independent of menus and transforms. It appears only for the logical active image. Expanded inline mode waits until the outline is visible before measuring/intersecting the image area with the viewport between the header and footer, then updates on scroll/resize so all four edges remain visible without covering sidebars or page controls. There is no persistent Original control/status; Review retains its O override and error/retry notifications.

Image and rendered-project swipe previews use a 32x32 [BlurhashCanvas](../../../src/components/blurhash-canvas.tsx) underlay from metadata instead of downloading and stretching a thumbnail. The canvas fills the metadata-fitted image box without cropping its normalized blurhash coordinates. Review uses the same fitted underlay, following image zoom/pan, rather than also drawing a duplicate full-card blurhash. Missing blurhash leaves the configured fitted background; unknown metadata leaves the neutral viewport until metadata arrives, without requesting a thumbnail.

Pending image blurhash canvases wait 150 ms before mounting and decoding (via `useDelayedBlurhashReveal`), so fast or cached navigations show the image directly without flashing a blurhash. Once revealed, the canvas fades in gently over 450 ms (`motion-safe:animate-blurhash-reveal-pulse`) while pulsing between 100% and 95% brightness over two seconds. Same-commit preview-to-active card handoffs share a ref-counted timeline keyed by file and source URL, applying negative `--blurhash-reveal-delay` and `--blurhash-pulse-delay` offsets so mid-fade handoffs continue smoothly without blinking or restarting. Only the canvas animates; the image and wrapper are not animated. Error fallbacks render immediately without delay, fade, or pulse; reduced motion keeps the 150 ms delay and renders statically at full opacity once revealed.

Images load above the fitted blurhash underlay, so browser-rendered pixels are never covered while loading or decoding. The underlay unmounts immediately after decoding, with no exit dissolve or minimum display duration. This is shared by Review and swipe previews, including cached images and detail upgrades. The active swipe preview releases as soon as the foreground is ready. Decode failures retain the blurhash/background fallback with an error message above it.

Image-only backgrounds sit on the fitted placeholder while loading, then return to the main image after decode. Readiness is tracked per source, cached full images are checked when mounted, and late completions from replaced sources are ignored. A failed full source retains the blurhash/background with the existing unavailable message. Audio retains its thumbnail artwork; gallery thumbnails are unchanged.

Video swipe previews, active loading previews, and the file-detail player's poster share `VideoPlaceholder`, rendering a 32x32 blurhash canvas in the metadata-fitted video box without fetching a thumbnail or extracting video frames. The canvas is dimmed to 50% opacity over black and uses the same gentle pulse as image placeholders. Natural sizing does not upscale beyond the video dimensions; zoom-to-fill fits the video aspect ratio to the viewport. The surrounding player area stays black. Missing blurhash or dimensions leaves black. The same dimmed preview remains through selection and loading, avoiding a black interlude. The player's poster fades away over 200 ms only after the actual first frame is presented, with an immediate handoff for reduced motion; its pulse stops on presentation, and changing the video source restores the loading placeholder.

Adjacent metadata remains observed, providing the blurhash as well as dimensions. Once metadata is available, adjacent image prefetching uses the exact same source selection as the upcoming card, including the optimized render URL instead of unnecessarily fetching a huge original. The former file-ID-only thumbnail warming is removed. No wider metadata window or unbounded visited-image cache is added.

The active image in the visible inline, theater, or fullscreen viewer and its active swipe preview request high fetch priority. Hidden inline images, neighboring swipe previews, and adjacent image prefetches use low priority. Retiring swipe cards lower their image priority as the exit starts. Active detail/checkpoint requests also use high priority, set before their source starts loading. These are browser scheduling hints, not guarantees; source selection and prefetch bounds are unchanged.

An eligible progressive viewer also uses the existing active-preview path on first entry, so its initial blurhash can give way to the optimized image without preventing swipe navigation while loading. A display-quality upgrade does not change the media-swipe identity or produce a zoom-level badge.

**Stationary toolbars:** Image-viewer menus are viewport-anchored siblings of the swipe cards in inline, theater, and fullscreen modes. They stay mounted above active and retiring cards instead of translating, rotating, or scaling with an image. Ratings still move with the card, and audio/video player controls are unchanged. Fit and 1x stay disabled while the logically selected image is still showing a loading preview; background and mode controls remain available.

Inline double-tap theater entry ignores toolbar controls and portaled overlays.
Those interactions also clear any pending image tap.

Zoom-level badges are enabled by explicit wheel, pinch, double-click, keyboard, or toolbar zoom actions for the current image, swipe card, and viewer mode. Automatic fitting on entry or image navigation stays silent, and feedback from the previous image is not carried onto its replacement.

Viewer navigation keeps Review's left/right sensitivities and horizontal elasticity. Horizontal tilt supplies a shallow downward arc around a virtual pivot 1.5 viewer-heights below the card's center; vertical pointer movement does not move the card after horizontal intent locks. Horizontal pivot travel is compensated to preserve pointer tracking, and the scale origin stays centered so incoming growth does not shift. Tilt progresses over the full exit distance, not the navigation threshold; outgoing cards continue rotating and descending to the end of the exit on the same native animation as their horizontal movement. Reduced motion disables the arc and tilt. Review uses horizontal-only rotation up to 12 degrees, reaching its maximum over `max(200px, deck width / 2)`. This preserves phone behavior while slowing rotation on wide decks; measured deck width reflects sidebars and immersive mode. Decision thresholds remain separate.

**Review transitions:** The visual deck renders the current card plus one next card, retaining outgoing cards only until their exits finish. All frames and filled backgrounds stay full-size and aligned; there are no depth offsets or progressively smaller card shells. Only media grows subtly from 98% to full size, using the file viewer's quadratic drag progress and 200 ms native reveal curve. Image backgrounds, controls, state badges, ratings, and decision overlays remain outside this cosmetic media transform. Filled image backgrounds are available even before the preview decodes. Media-ref cleanup removes scale from replaced loading containers so reused backgrounds cannot remain shrunk.

Normal Review uses the same `-mx-4 sm:-mx-6` page-margin breakout as file viewers; immersive Review spans the viewport width without a horizontal inset. Both modes use the compact direction counters beside the queue position in the existing progress row, with details available in their popovers. There is no separate overview row that appears after the first decision. Counters do not wrap, and the progress bar can shrink to fit.

The progress row also spans the full page/viewport width in both modes, with the same `px-4` internal padding rather than adding padding on top of the page gutters.

Normal Review's deck cancels the app shell's bottom padding with `-mb-4`, so its viewport meets the footer without a blank strip. Immersive Review keeps its full-viewport positioning.

Opaque exits use a 120 ms native transform animation with measured deck dimensions and rotation/shadow clearance. Entry and exit share the pointer-release timestamp, avoiding per-frame JavaScript transition updates and allowing another gesture before an exit finishes. Interrupted media promotion captures its current native scale without snapping. Retiring images/blurhashes preserve zoom/pan while interaction and pending detail work stop. The three-file metadata prefetch window is unchanged; `usePrefetchFileImage` warms the second upcoming initial image without rendering another card or fetching detail checkpoints. Decision bindings and footer actions are unchanged. Keyboard actions skip animations but use the frame-aligned scheduling below. Reduced motion uses full-size media with no growth or tilt and immediate exits.

Review keyboard decisions and Undo dispatch immediately for a separate press when no action is queued, frame is scheduled, or selection commit is pending. Separate presses retain FIFO order; queued actions dispatch at most once per animation frame, and the next dispatch waits until the updated queue position/file selection commits, so delayed rendering cannot apply another decision to the previous card. Held repeats remain frame-scheduled and use a conservative 70 ms interval, independent of viewer browsing, without building a backlog; key release discards pending repeat events, while separate presses remain queued. No-op Undo reports that no selection change occurred, allowing following commands to proceed during active review. Completion concludes the review: shortcuts unregister, pending actions are discarded, and the Undo handler refuses to reopen results. Recorded history remains available for completion/result browsing. Blur, hidden tabs, disabling shortcuts, unmount, text-input focus, and open overlays also clear pending work. Theater toggle remains immediate and ignores repeat events during active review. This limits keyboard dispatch, not gesture/footer actions, network completion, or image decoding.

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

Image, video, and audio viewers share theater/fullscreen mode in the persistent `MediaSwipeBoundary`, so navigating between any of these media types preserves the active mode. This state lasts only for the mounted viewer, not as a saved preference. Native fullscreen targets the boundary's stable DOM host, which stays mounted across media-type changes and retiring players; navigation does not request fullscreen again. The boundary's `useViewerMode` controller owns mode transitions, native fullscreen events, and error notifications. Switching from fullscreen to inline or theater waits for native exit; rejected requests preserve the current mode. Browser-native exit returns inline. Image fitting and zoom resets remain image-specific. Audio and video's `useVidstackViewerMode` adapter synchronizes player controls with the shared host, delegates transitions to the controller, and exits theater with Escape. Provider-native fullscreen remains available where the shared host API is unsupported.

The boundary also retains inline image expansion and video zoom-to-fill independently across mixed-media navigation. They start from the saved preferences when the boundary mounts; toggling them does not change those defaults. Incoming image and video previews use the retained destination sizing, not the outgoing viewer's sizing. In particular, audio/video previews beneath an expanded image use a top-aligned, fixed-height inline frame rather than centering within the taller image frame.

When swiping from inline audio/video toward an expanded image, the swipe viewport reserves the image's metadata-derived height as soon as the preview appears. The outgoing player retains its fixed height and top alignment, including during exit. The reserved height follows viewport-width changes and remains through the loading handoff, so the image's lower portion is not revealed abruptly after navigation. Cancelling releases the reservation; theater/fullscreen keep their viewport-sized layout.

Expanded-inline entry growth stays centered on the incoming media's frame through preview promotion and the viewer swap, even while the outgoing layout has a different height. This avoids a vertical bounce that looks like the zoom restarting. Drag and exit rotation retain their own centered origin.

Audio has theater and fullscreen controls alongside its playback settings. Its card fills the viewport in both immersive modes without subtracting inline header/footer space, and follows viewport resizing. Artwork retains its contained, natural sizing and the playback controls remain centered along the bottom. Quick-action tags use the immersive presentation in theater/fullscreen, just as they do for images and video.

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
- Individual bracket-key presses navigate immediately without a frame delay or
  dropping rapid separate presses. Held-key repeats remain frame-coalesced and
  throttled to a minimum 50 ms interval between dispatches (at most 20 per second;
  OS repeat timing and rendering can lower the actual rate), and a new press
  supersedes any queued repeat. Releasing the key for the latest queued repeat,
  window blur, hiding the tab, changing the current file/context, or unmounting
  cancels that repeat. Text-input focus and open overlays are checked again
  before a queued repeat dispatches, so work accepted earlier cannot interrupt
  typing or menus.

### `useFileActions`

Generates action buttons for a file.

```ts
const actionGroups = useFileActions(fileMetadata, {
  includeExternal: true, // Download, open in new tab
  includeThumbnail: false, // Thumbnail link
});
```

**Action groups:**

| Group      | Actions                                      |
| ---------- | -------------------------------------------- |
| Navigation | Open details in new tab                      |
| Management | Trash/Undelete, Archive/Unarchive            |
| External   | Download, Open original file, Open thumbnail |

Quick-action settings and menus use the same opening labels and icons:
**Open details** uses the details/document icon, and **Open details in new tab**
uses the file-text-share icon.
**Open original file** uses a media-specific icon when metadata is available,
and **Open thumbnail** uses the photo icon. Menus mark new-tab actions with a
trailing external-link indicator. Normal detail links retain their source
navigation context; the new-tab action opens the standalone file route.

### File actions and mutations

File actions use React Query mutation hooks for Hydrus requests, cache updates,
and request error handling. Editors and workflows own presentation and local state.

- `useFileActions` supplies labels and adaptive menu choices.
  `useFileManagementActions` sends explicit Archive/Unarchive/Trash/Undelete
  commands and guards pending requests for the same file. These setters can
  execute without file metadata.
- `useFileRatingActions` is shared by file controls, the Review picker, and
  Review bindings. `getRatingChange` and `isValidRatingValue` provide rating-value
  rules and count arithmetic. Count adjustments read current local data when
  clicked; the default single-file reader can be replaced by a gallery's own
  cache reader. Configured Favourite sets Like rather than toggling the rating.
- Scratchpad actions await the mutation
  promise for optional source hiding and the success link, so both run
  after the menu closes. Permission/API checks and pending indicators stay in
  the action presentation; request errors are reported by the mutation.
- Viewing-stat clear handlers read the owning gallery's current statistics and
  guard both clear requests together because Hydrus writes both fields.
- Notes use Save/Delete mutations. The editor manages drafts, required-field errors,
  live name-collision checks, and close-on-success behavior. Add or
  Rename requires loaded file metadata; same-name Save can run best-effort.

Review manages animation, immediate advancement, history, and prior-state
capture. It records inverses only for changes with known prior state and checks
pending/permission conditions before Undo. Failed requests report errors but do
not automatically reverse advancement. Multiple
mutations and Undo are best-effort, not atomic.

Rating mutations use field-scoped optimistic rollback to protect unrelated edits.
File-tag caches update after successful requests; pending or failed tag writes
do not change cached mappings. Unknown tag maps stay unknown until fetched rather
than being materialized as incomplete known maps. Note caches update after successful requests. Rename
saves the destination before deleting the original; if deletion fails, both
names remain in cache and the editor reports that partial failure explicitly.

Closed thumbnail menus mount no mutation or pending-subscription hooks. Open
surfaces observe the mutation cache for pending state. Actions read cached
metadata when needed; these reads do not trigger fetching.

Mutation promises reject on failure so React Query records error
state. Forms display expected validation errors inline, mutation hooks report
ordinary action failures, and programmer errors throw.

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
| `mediaStartLooped`      | boolean                                      | Video/audio loop by default                   |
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
