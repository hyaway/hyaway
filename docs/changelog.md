---
outline: 2
---

# Changelog

All notable changes to hyAway are documented here.

---

## 2026-11-30

### Added

- **Feature guide documentation** — Added 12 feature guides covering Overview, Review queue, Gallery, File viewer, Search, Pages, Quick actions, Ratings, Scratchpad, Watch history & statistics, PIN lock, and Settings

### Changed

- **Documentation & screenshots** — Converted feature guide and screenshot gallery images to AVIF, linked screenshots to their feature guides, expanded the "What is hyAway?" overview, and updated connection docs with current permissions and HTTP/HTTPS session-key behavior

### Fixed

- Fixed VitePress callout blocks in the Connection, Docker, and Build from source docs that were not closing properly after lists

---

## 2026-11-27

### Added

- **File-state overlay** — Floating inbox, trash, and deleted status icons now appear at the top left of the file viewer and Review cards, sharing one translucent pill when multiple states apply
- **Review setup page** — Empty review queues now open on `/review/setup`, separating swipe-binding setup from active Review
- **Create searches without leaving the current file** — Namespace tag-search actions now have an **Open search** switch; turn it off to save the search and open it later from the confirmation notification

### Changed

- **Faster navigation and startup** — Video and audio players, the Search query builder, and quick-action drag-and-drop now load only when needed, while common routes and upcoming media preload in the background
- **Gallery layout and animations** — Hidden thumbnails fade out smoothly while remaining items reflow without overshooting or jitter, the trailing gap after the last column is removed, and the **File info strip · menu** quick-action bar uses a larger 44 px touch target
- **File viewer spacing** — Removed the extra gap separating the file viewer from the floating footer
- **Review results summary** — Four action counts now switch between a 4-column row and a balanced 2×2 grid instead of wrapping into 3+1
- **Installed-app navigation** — File details open within the app instead of in a new tab, new-tab choices are hidden, and original files and thumbnails open in the current window
- **Image loading placeholders** — Fast-loading images no longer flash a blurhash; slower loads gently reveal it without restarting the animation when a swipe preview becomes active
- **Search controls** — The query builder uses a toggle with a visible active state, and namespace search-action labels use your configured namespace colors
- Mobile file breadcrumbs show just the file ID to leave more room for navigation
- Notifications use clearer status colors and distinct action buttons

### Fixed

- Thumbnail entry animations now follow the configured **Entry animation** duration independently from hover zoom, instead of always zooming in at the hover-zoom duration on load
- Sorting, filtering, or removing tags in the tags sidebar, search tag lists, and default query settings no longer flashes colors from recycled badges
- The tags sidebar scrollbar stays bounded between the header and footer
- Reordering or removing files in Review filmstrips keeps each remaining tile's state attached to the right file
- Permanently deleted files support swipe navigation and remain viewable in theater and fullscreen modes, with a deleted-file placeholder in swipe previews
- Touchpad double-tap-and-hold gestures swipe Review cards instead of accidentally zooming; virtual mouse drags also work in Review and file navigation
- Images in theater and fullscreen can be panned far enough to reveal their bottom edge above the floating controls
- Review cards no longer overlap the progress text in theater or fullscreen mode

---

## 2026-11-26

### Fixed

- Swiping over quick-action drag handles scrolls normally; holding a handle still starts reordering

---

## 2026-11-25

### Changed

- **Player styling** — Video and audio controls now match the app's buttons, icons, tooltips, keyboard shortcut labels, loading spinner, and seek and volume sliders
- **Player Settings** — Menus use the same styling and keyboard navigation as other app menus, with Tab and Shift+Tab leaving the menu even from submenus
- **Compact audio controls** — Narrow audio players place playback buttons below the artwork and show a single elapsed/remaining-time toggle, keeping long durations from crowding the action row

### Fixed

- Namespace suggestions support arrow-key navigation and Escape, handle pasted namespaces or full tags automatically, and dismiss the mobile keyboard after touch selection without dropping focus from the control
- Quick actions can be dragged reliably to the first or last position, including short lists with differently sized action cards
- Accordion headings show a visible keyboard focus outline, including when collapsed
- Review image cards show the next card's controls during swipes, dimmed and inactive until the card becomes active
- Tapping Review videos reveals or hides player controls without interfering with card swipes
- Swiping through Review videos in fullscreen keeps the moving card, quick actions, and next card visible
- Audio artwork stays the same size when a preview or loading card becomes active, with a consistent controls background
- Player buttons provide larger touch targets, and video controls wrap instead of overlapping on narrow screens

---

## 2026-11-21

### Changed

- **Video and audio players** — File details and Review now use Video.js 10's Compat interface, retaining theater mode, video sizing, and configured quick actions
- **Player controls** — Quick actions, Theater, and Settings share a consistent order. Fit/Natural size, fullscreen, picture-in-picture, and supported casting are grouped in Settings; audio speed and fullscreen also move into Settings, while volume remains directly accessible
- Player quick-action menus open above the seek bar like Settings, without moving ratings or file-state badges
- Video sizing uses clearer **Fit to viewer** and **Use natural size** labels, and only appears when fitting can enlarge the video

### Fixed

- Theater and video-sizing controls respond reliably to touch without losing keyboard activation

### Removed

- Audio boost, caption appearance and accessibility preference menus, and swipe-to-scrub are no longer available in the player

---

## 2026-11-19

### Added

- **Reorder quick actions** — Drag the handle beside an action's title to change its position, or use Space and the arrow keys to reorder with the keyboard. The saved order applies across galleries, file viewers, and Review
- **Last-opened search sorting** — Find searches you used most recently in the search list and tag menus
- **Search retention** — Unpinned searches move into a collapsed Hidden searches section after 30 days without use, with an adjustable age or the option to keep them visible indefinitely. Reopening or editing restores them, pinned searches are preserved, and automatic deletion is optional and disabled by default
- **Search cleanup** — Delete hidden, unpinned, or all saved searches from shared settings, with counts shown before deletion
- **Search dates** — Saved-search menus show when a search was created, last opened, and last edited; hidden searches also show when automatic deletion is due, if enabled

### Changed

- Quick-action settings use clearly separated cards, with remove buttons beside their titles and configuration controls grouped without nested boxes
- Video loading and swipe previews use a dimmed blurhash over black instead of a thumbnail, keeping the video's proportions and fading away when its first frame appears
- Inline image expansion and video zoom-to-fill choices stay active when navigating between media types, without changing saved defaults
- Swiping between files requires a shorter drag than Review decisions

### Fixed

- Confirming text with an input method no longer prematurely commits tags, namespaces, similarity distances, or search sort values, or selects a highlighted suggestion
- The saved-search sort menu opens beside its button instead of overlapping it and accidentally highlighting an option
- Swiping from audio or video to an expanded image keeps the incoming image's height and alignment stable, avoiding a vertical bounce during the transition
- Dragging beyond the first or last file reveals the page background instead of the current image's average color; incoming cards stay shadowless while growing into place

---

## 2026-11-18

### Added

- **Close remote pages** — Close a Hydrus page from its footer’s More menu on Hydrus v696 or later
- **Always-visible quick actions** — Keep thumbnail actions visible over images, either individually or in a combined menu
- **Audio viewing modes** — Switch audio between inline, theater, and fullscreen using player controls

### Changed

- Keyboard navigation in the file viewer and keyboard actions in Review respond immediately to individual key presses, while held keys remain paced
- Similarity searches now have editable reference hashes and distances in the search builder, with presets and custom distances in one field
- Gallery settings now separate layout, thumbnails, interaction, quick actions, ratings, and the tags sidebar for easier navigation
- Media viewer settings group display and image-loading options more clearly; Review shows settings suited to its start, active, and results pages
- Active Review shows a read-only summary of the selected swipe profile and actions instead of a disabled editor
- Search actions use distinct icons, and quick-action settings show numbered labels
- Connection settings warn when the Hydrus version is too old to close remote pages

### Fixed

- Images stay fitted and centered when navigating between files in theater or fullscreen mode, instead of inheriting the previous image’s position while loading
- Images appear sooner during keyboard navigation instead of lagging behind background changes while file details update
- Held-key file navigation stops on key release or switching windows, and queued repeats no longer interfere with typing or open menus
- Theater and fullscreen stay active when navigating between images, videos, and audio
- Audio cards fill the viewport in theater and fullscreen, with controls remaining accessible as the window resizes
- New swipe profiles immediately focus the name field for renaming

---

## 2026-11-17

### Added

- **Numeric tag filters** — Compare tag numbers such as page or chapter, including tags without a namespace or across any namespace, directly from the structured search builder
- **Find similar files** — Open a reusable similarity search from file actions, with Hydrus distance presets and custom search distance
- **File relationship filters** — Find duplicate-group best-quality files or search by counts of duplicates, alternates, potential duplicates, and false positives
- **Namespace tag-count filters** — Search by how many tags a file has in a chosen namespace, with configured suggestions, custom namespaces, and unnamespaced-tag support
- **Word and metadata filters** — Search by extracted word count or presence and filter files by XMP, IPTC, or software/source metadata
- **File details quick actions** — A lightning menu beside the image background, theater, and fullscreen controls reuses your configured thumbnail actions, including rating pickers and tag actions. Available inline, in theater mode, and in fullscreen, without adding actions to the footer's More menu
- **Review quick actions** — Access configured actions from active Review images, including Open details. File changes do not advance the queue or enter decision history; subsequent swipes use the updated file state
- **Audio and video quick actions** — The same lightning menu is available in player controls in both file details and Review, styled to match the player
- **Review player controls** — Video players share file details' Zoom/Fit, Theater, and Fullscreen controls; audio players also offer an expand/collapse toggle

### Changed

- Gallery hover zoom now subtly enlarges only the image inside each card by 4%, matching the review filmstrip while keeping cards, footers, and controls fixed in size
- **Hover overlay quick actions** — Overlay modes are now labeled Hover overlay and fade in on hover, keyboard focus, or while a menu is open, using the hover zoom duration setting; touch devices keep them visible
- Review result filmstrips follow your gallery quick-action display setting, using combined menus for Footer and Hover overlay modes and respecting Hidden
- Footer and Footer strip quick actions use solid, theme-matched highlights; the interactive footer strip matches ordinary metadata styling at rest
- Show file tags opens the existing tags sidebar, using its mobile drawer in theater and fullscreen modes
- Compact video controls keep Quick actions at the bottom right beside the display-mode controls
- File-opening actions use clearer labels to distinguish opening details, opening details in a new tab, and opening the original file or thumbnail
- Open details in new tab uses a distinct icon, and thumbnail overflow menus identify externally opened files with an external-link indicator

### Fixed

- Review filmstrip metadata stays readable on narrow thumbnails instead of shrinking, truncating only when space runs out
- Footer strip quick-action backgrounds no longer obscure file metadata
- Quick-action menus stay anchored to their button without shifting after opening or dismissing when a held click is released
- Menus, nested rating pickers, and tag drawers remain accessible inside native fullscreen viewers instead of appearing behind them
- Open menus keep arrow keys from panning images or triggering Review decisions
- Tapping image quick actions and then Show file tags no longer also enters theater mode
- Immersive Review keeps its footer behind the image and its player controls behind open drawers
- Escape closes Review's tags drawer without also collapsing Review

---

## 2026-11-16

### Added

- **Show file tags** — Browse a thumbnail's tags without opening the file, with filtering, sorting, and tag actions in a sidebar. The source file stays highlighted, and a small preview with file details helps identify it
- **Search by namespace** — Search any or all matching tags from a thumbnail, with a searchable, color-coded namespace picker and support for custom namespaces
- **Views and viewtime filters** — Choose any combination of the media viewer, preview, and Client API from one context selector, with all three selected by default

### Changed

- Tag searches reuse the most recently modified matching search, including its filters, sort order, and file domain, instead of creating duplicates; searches with different draft edits remain separate
- Quick-action settings group choices by category and separate configured actions more clearly
- Pick rating actions show the selected service's icon, making different rating services easier to distinguish

### Fixed

- Thumbnail action buttons no longer briefly dim or lose keyboard focus during pending operations; repeat activation remains blocked
- Searching a single namespace tag no longer creates an unnecessary OR group
- All-context views and viewtime searches now include Client API activity, including existing saved searches

---

## 2026-11-15

### Added

- **Thumbnail quick actions** — Choose actions for gallery thumbnails and their context menus, including archive, trash, download, quick rating, and quick tagging
- Customize quick-action placement with overlay, footer, footer-strip, and floating-button layouts, combined menus, or hidden controls; Overlay is the default
- Customize primary and secondary thumbnail clicks independently, including opening the full context menu or just quick actions
- Configure **Pick rating** for one service and choose its value when opened, without applying a preset rating

### Changed

- Quick rate toggles its preset on/off and shows its applied status; counter actions keep adjusting with service icons and small plus/minus indicators
- Dark-mode context and dropdown menus use a subtle purple highlight to make hovered and focused items easier to distinguish

### Fixed

- Arrow keys stay within thumbnail menus instead of moving focus to another thumbnail
- Rating controls use Left/Right arrow keys to match their horizontal layout, without a separate Tab sequence

---

## 2026-11-10

### Changed

- Large galleries defer unused context-menu actions until a menu is opened, reducing overhead while browsing

### Fixed

- Archive, Unarchive, Trash, and Undelete preserve the requested action and prevent conflicting requests for the same file, even after closing and reopening a menu
- Consecutive rating changes and count adjustments use the latest local value rather than an outdated value
- Failed rating updates roll back their temporary displayed value so the change can be retried
- Review Undo keeps history available while a required file or rating change is still in progress, and does not reverse file actions that were unchanged or unavailable
- Closing thumbnail menus no longer loses scratchpad completion feedback; reopening menus preserves busy indicators for ongoing scratchpad and view-stat updates
- Clearing API views or viewtime preserves the latest locally known value of the other statistic and prevents conflicting clears; unavailable actions explain why, and failed requests show an error

---

## 2026-11-09

### Changed

- Review swipe feedback uses a half-strength full-card tint while keeping action labels readable, without an extra color flash on release
- Completed Review summaries now live on a dedicated Results page, separate from active Review

### Added

- Ctrl+Z undoes Review decisions without overriding Undo in text fields
- Review completion thumbnails open in decision-group file viewers, with previous/next navigation, keyboard shortcuts, and swiping within that group's results for the current session
- Review result viewers show action-group breadcrumbs and are accessible only while the review is complete
- Each completed Review filmstrip can open as a full, session-only gallery; file-viewer group breadcrumbs return to that gallery
- Review result galleries can start a fresh review of their files, making it easy to revisit skipped decisions

### Fixed

- Review shortcuts stop when review concludes, so queued actions or Undo cannot reopen completed results
- Clicking Review navigation on completed results no longer briefly leaves and reloads the Results page

---

## 2026-11-08

### Changed

- Review uses full-size aligned cards with a subtle media-only reveal, replacing the stepped three-card stack; outgoing cards slide fully beyond the deck without fading
- Review spans the full page width and uses the file viewer's gentler image reveal; decisions remain available while outgoing cards finish their native exits
- Review uses a fill-aware backing background; background choices persist while advancing through images
- Review card rotation adapts to the viewer width, preserving phone sensitivity while rotating more gradually on wide desktops
- Review uses compact counters in the progress row in both normal and theater mode, leaving more space for the image
- Review keyboard decisions and Undo follow rendered frames in order, preventing rapid keys from acting on the same card twice; held repeats stop cleanly on release

### Fixed

- Outgoing Review images retain their zoom and position until their exit finishes
- Review images no longer suddenly resize when the first decision's stats appear
- Review card frames match the file viewer's inset styling instead of using a separate border
- Image-only backgrounds no longer color the backing viewport, avoiding a colored border around smaller swipe cards

---

## 2026-11-03

### Changed

- File pages and Review share a resize switch and **Resized image quality** slider under **Media viewer → Image quality**, separately from expanded-image settings; quality defaults to 95 and displays numeric values through 100
- Resizing starts oversized static images with a screen-sized preview; zooming loads more detail automatically. Disabling it loads originals directly. Gallery settings remain independent

### Fixed

- Swiping between expanded images no longer makes the incoming image suddenly resize or shift vertically

---

## 2026-10-26

### Changed

- Image detail now loads after wheel/pinch zoom settles for 150 ms, using the final zoom level without delaying interaction; explicit commands remain immediate
- Large images use growing lossless detail checkpoints with 16, 32, 64, 128, 256, and 512 MiB bitmap budgets before the original, skipping unnecessary levels; decoded-size optimization now starts above 32 MiB
- Review and image-swipe cards show soft blurhash placeholders instead of stretched thumbnails while images load, avoiding extra image-thumbnail requests; video/audio posters and gallery thumbnails are unchanged
- Cold images emerge from their blurhash with a subtle 100 ms dissolve; cached images and detail upgrades stay instant, and reduced motion disables the transition
- Blurhash placeholders gently pulse in brightness without transparency while waiting for an image; reduced motion and error fallbacks remain static

### Fixed

- Prefetched images no longer briefly show a blurhash while waiting for a repeated decode; they appear directly, while genuinely cold images keep their reveal animation

---

## 2026-10-25

### Changed

- Massive images gain an on-demand lossless WebP detail step at up to half-resolution, capped at 50 MiB decoded; deeper zoom skips to the original without changing zoom or pan
- Optimized images now account for decoded bitmap size over 50 MiB as well as the configured file-size threshold
- Review and file viewers show a pulsing loading outline on all four sides for detail upgrades instead of a persistent Original control in Review; loads finishing within 200 ms show no outline
- Any zoom on a Review card and expanded inline ("large") mode on file pages now request higher-resolution detail immediately, while theater/fullscreen Fit remains optimized
- Review now loads images automatically from thumbnails to optimized previews and original detail on zoom; O loads the original without toggling modes, and obsolete Review image-loading preferences are removed
- Large images progressively load from thumbnails to lossless optimized previews; higher-resolution sources load on demand without changing scale or pan, independently of the gallery's quality setting
- Review's maximum preview quality now uses lossless WebP and is labeled Lossless; lower quality settings and gallery-grid rendering are unchanged
- Upcoming image cards use optimized screen-sized renders for eligible large images
- Image-viewer menu buttons stay in place while swiping between images
- Incoming media cards hold near their starting size longer and accelerate to full size with a quadratic ease-in curve
- Image-card backgrounds stay opaque during swipes, while the swipe-intent tint remains
- File-viewer drags follow a shallow lower-pivot arc instead of drifting with vertical pointer movement, with restrained tilt that continues through the full exit rather than stopping near the swipe threshold; Review's four-direction gestures are unchanged
- Dragging past the first or last file now gives a small rubber-band pull and returns to the same card, without a boundary toast

### Fixed

- Review images zoom on the first wheel step without adding empty space, and large images no longer snap back to Fit too early
- Review status/rating badges and swipe-decision overlays stay above progressively loaded images
- Loaded swipe images no longer drop back to thumbnail quality on release or when revisiting a cached image
- Swiping into a loading image now shows its thumbnail until the full image is ready, without pausing navigation or changing the fitted size
- The viewer section uses the full image average color and keeps it through swipe release, incoming-card growth, and loading
- Incoming image previews reserve their size before loading, preventing the colored image area from appearing only after a first-time swipe
- Switching images in theater or fullscreen no longer shows an automatic zoom-level notification; manual zoom feedback is preserved

---

## 2026-10-24

### Fixed

- Incoming images no longer pause and snap to full size on release while navigation is rendering
- Media swipes now use independently keyed cards like Review: outgoing cards finish their animation without blocking the next image or drag, including while navigation or loading is still catching up
- The underneath media card grows early with a front-loaded curve, then gently settles to full size as the outgoing card leaves; swipe sensitivity still controls when navigation commits

---

## 2026-10-23

### Changed

- Image slide navigation now also supports left-mouse dragging, while clicks, double-clicks, and zoomed-in panning keep their existing behavior
- Image navigation now uses review-style cards with diagonal dragging and tilt, revealing a single previous or next image underneath according to drag direction
- Media cards now move together with their viewer buttons, player controls, and ratings, with the same release-to-navigate behavior for images, video, and audio
- Swiping zooms the entire incoming media card into place, keeping artwork, backgrounds, and ratings together, with a subtle incoming-image tint in the exposed backdrop; checkerboard backgrounds keep a neutral backdrop
- Media-card navigation uses Review's saved left/right swipe sensitivities, with a very subtle color tint only when the navigation threshold is crossed and no text or arrows
- Video thumbnails now fade into playback after the first frame is presented, keeping the preview visible while the video loads
- Audio players now retain their swipe-preview artwork and background, with stationary artwork and playback controls fading in below it
- Audio artwork uses the default background instead of checkerboard when that image setting is selected
- Previous/next keyboard shortcuts use a leading-edge throttle, including rapid taps and direction changes, without queued navigation after release
- Keyboard navigation is batched into one animation-frame callback, using the latest direction when multiple inputs arrive before a frame
- Button and keyboard image navigation now swaps images directly without fading; theater and fullscreen keep the image mounted during key-repeat

### Fixed

- Theater and fullscreen fit images consistently after Fit, zoom resets, and swipe navigation, without adding a bottom gap
- Reopening an image viewer keeps the Fit indicator and swipe navigation in sync with the fitted image
- Rapid swipes no longer leave an undersized thumbnail on screen before the full-size image appears
- Theater and fullscreen keep fitting images centered after double-click zoom resets and file navigation
- Images no longer briefly disappear when a slide finishes and the incoming preview hands off to the loaded image
- Theater and fullscreen controls remain visible and clickable above image cards
- Image viewer controls no longer blink when navigating between files
- Seeking, adjusting volume, and using player controls no longer trigger accidental file navigation
- Rapid consecutive card swipes no longer lose a drag that starts while the previous card is still exiting
- Background choices made in the viewer now persist when switching between images and audio, including average-color backgrounds
- Video card previews now use a black background and display thumbnails at the video's expected size rather than thumbnail size

---

## 2026-10-22

### Added

- **Page navigation shortcuts** — Page Up and Page Down keep their native scrolling behavior and focus the topmost unobstructed thumbnail in the current column in a gallery
- **Touch image navigation** — Drag images side by side to move between files, with snap-back for cancelled swipes. Works inline and at fit zoom in theater/fullscreen; zoomed images still pan

### Changed

- **Gallery keyboard navigation** — Left and Right now follow a consistent visual row across uneven masonry columns, while Up and Down stay within the current column
- Keyboard controls now behave consistently across thumbnail galleries, Hydrus Pages, and the review filmstrip

### Fixed

- Thumbnail keyboard focus now survives scrolling outside the rendered window, restores the intended item, and completes the requested navigation
- Home and End now keep keyboard focus while moving to distant items in large virtualized galleries
- Page Up and Page Down keep the focused thumbnail visible below the sticky header
- Page Down no longer reopens the auto-hiding header while focusing the next thumbnail
- Programmatically focused thumbnails now reliably show their keyboard focus ring
- Temporary gallery focus during virtual navigation no longer draws a border around the entire grid
- Thumbnail hover zoom no longer activates from touch presses and is limited to devices with fine-pointer hover
- Images no longer jump to the top-left corner when rapidly zooming out in fullscreen or theater mode
- Inline images no longer briefly flash before loading when navigating between files

### Security

- **Node.js security update** — Development and source builds now require Node.js 24.22.1+ (24.x LTS). Regenerating packaged docker containers.

---

## 2026-06-27

### Added

- **Hydrus page creation** — Searches can now be saved as Hydrus file-search pages, and the Pages view can create new page-of-pages destinations
- **Namespace search sorting** — Search results can now sort by Hydrus namespace presets or custom namespace chains
- **Scratchpad** — Send files to a configurable Hydrus scratchpad page from galleries, file pages, and review, with an option to hide sent files from the current view. Use this to mark files for revisiting on full desktop client and performing advanced actions later.
- **Metadata loading actions** — Galleries can load all file metadata on demand, with settings to load metadata eagerly by default or for namespace-sorted searches
- **Search cleanup** — Saved searches can now be deleted automatically after they are saved as Hydrus pages

### Changed

- Gallery metadata now loads 256 files per default page, with larger batches when loading all metadata
- Connection settings now warn when the connected Hydrus Client API is missing features needed for page creation, searches, tags, and watch history

### Fixed

- Image fullscreen and theater navigation now resets pan and zoom between files while preserving viewer mode during rapid keyboard navigation
- Thumbnail galleries now correctly load only one batch at the end of the gallery when loading takes longer

---

## 2026-06-23

### Added

- **Tag swipe actions** — Review swipes can now add or remove tags while moving through files
- **Swipe action profiles** — Save and switch between review swipe setups for different tagging and rating workflows
- **Review stats breakdown** — Click action counts in review to see all applied actions. Tooltips over actions with secondary actions that describe everything that will be performed
- **File tag sidebars** — File details and Review now show the current file's Hydrus tags in the right sidebar
- **Tag sidebar sorting** — Gallery tag sidebars can sort by Count or Namespace, while new file tag sidebars can use Hydrus order or Namespace sorting

### Changed

- The Pages sidebar header, tree rows, and last-opened page item now use the consistent sidebar styling as the rest of the app
- Tags sidebar header is now better aligned with the app header and buttons
- File tag sort settings now also apply to the inline tags list on file detail pages
- File detail tag filters now stay synchronized between the inline tags list and the file tags sidebar

### Fixed

- File open, link, and download actions no longer trigger twice for some users
- App pages now reserve scrollbar space to prevent width jumps on navigation, while Review, video theater, and viewer overlays keep edge-to-edge layouts
- Hydrus page cards now handle hidden files in their preview thumbnails and file counts

---

## 2026-06-02

### Changed

- Hydrus page breadcrumbs on small screens now show only the page name, keeping parent folder names out of the compact header

### Fixed

- Thumbnail galleries now keep loading the next visible files after review actions hide a large batch of images

---

## 2026-06-01

### Added

- **Local gallery hiding** — Hide files from Hydrus-backed galleries until next data refresh/next session
- **Review hiding** — Hide files when performing review actions based on Hydrus setting "Remove files from view when they are archive/delete filtered" and "--even skipped files". Hiding is scoped to galleries that contributed to review. This is hyAway only and persists until next data refresh/session
- **Hide from view** — Thumbnail context menus now include a direct action for hiding a file from the current gallery view
- **Hide trashed files** — Trashing files hides them from view if Hydrus setting "Remove files from view when they are sent to the trash" is enabled. This will hide file in Hydrus pages. For search based queries this persists until next data refresh/session
- **Show hidden files** — Galleries with hidden files offer a footer action to show them again
- **Review source links** — Review completion now shows buttons for every source that contributed files, including saved searches, Hydrus pages, and predefined galleries
- **Latest opened page** — The pages list now adds a special card for the most recently opened Hydrus page when it still exists, and attempts matching after Hydrus assigns it a new page key on Hydrus client restart
- **System predicate comparisons** — Query builder system predicates now support greater-than-or-equal and less-than-or-equal comparisons (Hydrus versions >= 673)
- **Rating search predicates** — Search builder system predicate menus and autosuggest now include Hydrus rating services, including value comparisons, has rating, and no rating searches
- **File note editing** — File details now let you add, rename, edit, and delete Hydrus file notes inline when note editing permission is granted
- **File details note expansion** — Appearance settings now let long file notes open expanded by default

### Changed

- Query builder file predicates are now grouped together, with file type and file size shown first
- Review completion buttons now wrap on narrow screens and take full width on the smallest layouts
- Pages filter now matches terms across parent groups and leaf page names, which allows entering both at the same time

### Fixed

- Search builder dropdowns now stay within the visible mobile viewport when opened near the bottom of the screen

---

## 2026-05-20

### Added

- **Gallery image loading modes** — Thumbnail galleries now let you choose between Hydrus thumbnails, optimized images, and full-size originals
- **Optimized image controls** — Gallery and review settings now let you tune optimized image quality and choose the file size where Hydrus should return a smaller image

### Changed

- The previous full-size thumbnail toggle has been replaced with clearer image loading mode choices

### Fixed

- Image viewer wheel scrolling no longer jumps immediately to maximum zoom
- Image viewer mouse-wheel zooming stutter fixed

---

## 2026-05-19

### Added

- **Full-size gallery images** — Thumbnail galleries can now load original static images instead of thumbnails
- **Gallery footer toggle** — Gallery display settings now include a footer toggle for showing or hiding the metadata strip below images

---

## 2026-05-17

### Added

- **Search page** — New Search page accessible from the homepage and sidebar, with saved searches
- **Query builder** — Visual builder for complex searches with tag rules, OR groups, and negation
- **System predicates** — Build searches using Hydrus system predicates for file properties, dimensions, duration, file type, tags, and related metadata
- **Sort controls** — Sort search results by import time, file size, dimensions, duration, tag count, views, random order, hash, and color properties
- **Tag autocomplete** — Autocomplete tag input powered by Hydrus tag search
- **Instant search** — Automatically re-fetch results as search rules change
- **Pinned searches** — Pin search tabs so important searches stay available while clearing or managing the rest
- **Default query** — Save a default set of tags and system predicates that pre-populate each new search tab
- **Favourite tags** — Save favourite tags in Hydrus; favourite tags now show a special icon wherever tags are displayed
- **Favourite tags autosuggest** — Favourite tags appear in search autosuggest by default
- **Tag actions** — Press any tag badge to start a new search, include or exclude it from saved searches, or add or remove it from favourites
- **PIN lock** — Protect the app with a 4-digit PIN required for each new session
- **Read-only ratings** — Mark rating services as read-only so their values stay visible without edit controls on file pages or review actions

### Changed

- Reset connection settings now offers two actions: reset API values only, or reset API values and clear saved data such as searches, review queue, and watch history
- Opened Hydrus pages now show their parent page path above the title, with hierarchy colors matching the pages list
- Page breadcrumbs now show the actual page name and parent group path instead of the URL slug
- Pages search fields now include clear buttons in both the main page view and the pages sidebar
- Review completion now includes a "New random inbox" action that fetches a fresh random inbox set when opened
- Opening "Recently inboxed" from review completion now refreshes that gallery before navigation
- "Add to review" actions now use a distinct cards-with-plus icon to differentiate them from "New review"
- Documentation screenshots have been updated to show new features
- Updated major dependencies including Vite 8, TypeScript 6, ESLint 10, and react-zoom-pan-pinch 4

### Fixed

- Large collections with 100k+ files now load faster; searches and metadata fetching no longer cause the UI to hang
- File actions now update gallery metadata more consistently after trashing, restoring, archiving, unarchiving, rating, or clearing view stats, so returning from a file detail page shows the correct file state and icons
- Image viewer background now correctly matches the fill-canvas placeholder to the configured background preference
- File viewer image loading UI now respects the media viewer background preferences, preventing a brief average-color flash when opening images
- Light theme text no longer appears thin because it now uses subpixel antialiasing for fuller weight
- Inputs and form fields now have darker borders in light theme
- Page headings no longer take excessive vertical space when text wraps to multiple lines
- Pages search inputs now preserve typed spaces while still trimming searches and highlights correctly

---

## 2026-03-19

### Changed

- Error screens now display the request URL and HTTP status code for easier troubleshooting
- Updated dependencies

### Fixed

- Thumbnail gallery no longer blocks rendering when thumbnail dimensions can't be loaded from Hydrus

---

## 2026-02-10

### Added

- Rating service dropdowns in swipe bindings now show service icons

### Changed

- Review swipe thresholds now allow a 1% minimum and finer adjustment (snaps to 1%, then 5% increments)
- Ratings overlays and inc/dec controls are styled closer to Hydrus, with improved theme-aware coloring

### Fixed

- Review swipe direction/opacity calculations now safely handle zero-size cards and edge-case threshold ranges

## 2026-02-08

### Added

- **Immersive/Theater mode in review queue** — Hide most UI shell for distraction-free reviewing
- **Double-tap to zoom in review queue** — Double-tap images in review queue to zoom in for a closer look. Previously you could only zoom in with pinch gesture. This is now similar to behavior in theater mode for full file viewer.
- **Review completion filmstrip preloading** — Thumbnails in the decision filmstrip are preloaded when they appear in virtualized rendered items instead of when they appear on the screen for smoother scrolling.
- **Filmstrip scroll restoration** — Decision filmstrips remember horizontal scroll position when returning from file details
- **Review completion follow-up actions** — New buttons to browse inboxed files or random inbox after finishing a queue
- **File viewer preloading** — Adjacent image files are preloaded when browsing files for faster navigation

### Changed

- Review completion screen file descriptors reflow better
- Swipe thresholds use finer steps and allow lower minimums for more precise tuning
- Settings accordion sections scroll into view when expanded
- Navigating away via browse pages button in review completion screen no longer clears the queue — only the explicit "Clear" button does
- Dev builds use distinct PWA name and icons to differentiate from production installs

### Fixed

- Scroll lock no longer persists when navigating pages before completing review

---

## 2026-02-07

### Added

- **Undo as swipe direction** — Undo can now be assigned to any swipe direction, allowing one-gesture undo without the dedicated footer button
- **Swipe bindings in settings page** — Swipe action configuration is now accessible from the main settings page and sidebar, not just during review mode

### Changed

- Swipe and keyboard animations improved — footer buttons and keyboard actions now skip exit animations
- Review footer dynamically hides standalone undo button when undo is bound to a swipe direction
- Review controls settings reorganized into collapsible accordion sections (swipe actions, thresholds)
- Swipe bindings editor warns when queue is active and disables editing until cleared
- Default down-swipe binding changed from "skip" to "undo" (existing users migrated automatically unless customized)
- Undo-bound swipe overlay shows disabled state when there's nothing to undo

### Fixed

- Dragging cards out of bounds in review mode no longer causes vertical page scrollbar to appear or allow scrolling to the empty area

---

## 2026-02-06

### Added

- **Rating actions on swipe** — Swipe directions can trigger rating changes (like/dislike, numerical stars, or inc/dec) alongside the primary file action, allowing one-gesture triage + rating
- **Customizable swipe bindings in review mode** — Each swipe direction (left, right, up, down) can be mapped to any file action (archive, trash, or skip), plus optional secondary action for setting a rating
- **Per-direction swipe thresholds** — Each direction now has its own configurable activation threshold instead of shared horizontal/vertical values
- **Decision filmstrip on review completion** — After finishing a review queue, each direction group shows a horizontally-scrolling filmstrip of thumbnails so you can see which files were sorted where
- **Context menu in review filmstrip** — Right-click thumbnails in the decision filmstrip for the same actions available in gallery context menus
- **"More actions" overflow menu in review footer** — Access file actions (open externally, download, copy URL, etc.) for the current file without leaving review mode
- **Rating colors from Hydrus** — Rating overlay badges and controls now use the custom colors configured in your Hydrus rating services instead of hardcoded defaults
- **Rating overlay source setting** — Choose between "Hydrus" (use the server's thumbnail visibility flags) and "Custom" (manual per-service toggles) for controlling which ratings appear on thumbnails
- **Orphaned rating service cleanup** — Rating settings now detect services that were removed from Hydrus and let you delete their leftover local settings

### Changed

- Review footer supports up to 7 buttons (undo, 4 directional actions, rating, more) with responsive layout on small screens
- Swipe threshold overlay now displays the icon and label for each direction's configured binding instead of generic direction arrows
- Review completion screen redesigned with a grid stats breakdown and per-direction filmstrips
- Stricter rating service type parsing via Zod discriminated unions

---

## 2026-01-28

### Added

- **ARM64 Docker support** — Docker images now support both AMD64 and ARM64 architectures, enabling deployment on Raspberry Pi, Orange Pi, and other ARM-based devices

---

## 2026-01-26

### Added

- **Ratings support** — View and set like/dislike and numerical (star) ratings from Hydrus on files. Requires "edit file ratings" permission to set ratings.
- **File ratings section** — Dedicated section on file details page showing all rating services with interactive controls
- **Ratings overlay** — Ratings display on thumbnails and file viewers, configurable per rating service
- **Ratings in review queue** — Set ratings while reviewing files with touch-friendly buttons and visual feedback
- **Ratings settings** — Control which ratings appear in overlays and review mode, per service
- **Gesture sensitivity settings** — Customize horizontal and vertical swipe thresholds in review mode
- **Gesture threshold debug overlay** — Visual grid showing swipe zones when adjusting gesture sensitivity
- **Background toggle button** — New button in file viewer and review queue card to cycle through background colors for transparent images
- **Keyboard shortcut hints** — Buttons now show keyboard shortcuts in tooltips on hover

### Changed

- Session key is automatically disabled when using HTTP (non-HTTPS) connections for compatibility. You can still reenable it and it will use alternate flow to refresh that doesn't need https.
- Reorganized review queue settings with consolidated ratings and gesture controls
- Moved thumbnail card size settings into layout section since usually updating them at the same time
- Improved more error pages (e.g. auth error page) to show full stack traces for easier debugging
- Permissions page now shows "edit file ratings" permission status

### Fixed

- Don't use `navigator.locks.request` when it doesn't exist (in HTTP contexts). This should when, for example, serving docker image via `http://192.168.x.y` and calling hydrus in `http://192.168.x.y:45869`

---

## 2026-01-22

### Added

- This changelog page
- Screenshots page in documentation

---

## 2026-01-21

### Added

- New PWA icons with gradient background style — re-pin the site to see them
- Long press menu on home screen with shortcuts to pages, random inbox, and review queue
- Prebuilt Docker image for self-hosting at [ghcr.io/hyaway/hyaway](https://github.com/hyaway/hyaway/pkgs/container/hyaway)
- TrueNAS Scale instructions and Docker Compose sample for the prebuilt image
- Notes indicator icon in gallery thumbnails

---

## 2026-01-19

### Added

- Swipe navigation between files in page-scoped file details view
- Search in pages list
- Folder indicators showing which folders pages belong to
- Sidebar file tree view for pages, with search
- Notes and URLs display on file details page
- Page-level error boundary with full stack trace
- Global error boundary with full stack trace and minimal dependencies

### Fixed

- Trailing slashes in API URLs now handled correctly
- Video playback on Safari/iOS with H.264 fallback and poster image
- Browser compatibility for older devices and Safari via `requestIdleCallback` polyfill

### Changed

- Removed ASCII tables from documentation for cleaner rendering

---

## 2026-01-18

Initial release of hyAway.

### Added

- **Review queue** — Swipe to archive (right), trash (left), or skip (up) files from your inbox. Keyboard shortcuts available with undo (down). Actions are sent immediately to Hydrus.
- **Gallery browsing** — Masonry layout with responsive lanes, infinite scroll, and keyboard navigation
- **Predefined galleries** — Random inbox, recently inboxed, recently archived, recently trashed, local watch history, remote watch history, most viewed, and longest viewed
- **Hydrus pages** — Browse your open Hydrus pages directly
- **File viewer** — View images, video, and audio with pan/zoom controls
- **File details** — Metadata and tags display for each file
- **Watch history** — Track viewing history locally and send view events to Hydrus
- **Customization** — Configure gallery layout, thumbnail sizes, lanes, and data fetching behavior
- **Dark/light theme** — Automatic system-aware theme with manual override
- **Mobile-first design** — Touch-friendly interface optimized for phones and tablets
- **Self-hosting** — Deploy with Docker or any static web server
- **Hosted instance** — Use directly at [hyaway.com](https://hyaway.com)
