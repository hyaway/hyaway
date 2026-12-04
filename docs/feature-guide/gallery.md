# Gallery

hyAway uses a responsive masonry thumbnail gallery across **Pages**, **Search**, **Random inbox**, **Recent Activity**, and **Statistics**.

![Masonry thumbnail gallery](../images/feature-guide/gallery-masonry.avif)

## Thumbnails and badges

Each thumbnail can display extra information without opening the file:

- **Rating overlays:** Displays ratings in the top-right corner of the thumbnail. You can use your Hydrus overlay settings or choose custom per-service visibility under **Ratings** settings.
- **Footer strip:** An optional strip below each thumbnail showing file size (or view count, view time, or last-viewed time in **Statistics** views), video and audio indicators, a notes icon, and file status icons (inbox, trashed, or permanently deleted).

## Interacting with thumbnails

- **Click and right-click:** By default, left-clicking or tapping a thumbnail opens the file viewer, and right-clicking opens the context menu. You can customize both actions and how quick action buttons appear on thumbnails in [Quick actions](./quick-actions).
- **Keyboard navigation:** Focus any thumbnail in the gallery and move through the grid with the keyboard.

| Key                                 | Action                         |
| ----------------------------------- | ------------------------------ |
| `Left`, `Right`, `Up`, `Down arrow` | Move focus between thumbnails  |
| `Home` / `End`                      | Jump to the first or last file |
| `PageUp` / `PageDown`               | Jump up or down by one screen  |
| `Enter`                             | Run the primary action         |
| `ContextMenu` or `Shift+F10`        | Open the context menu          |

## Gallery actions

Use the floating bottom bar on any gallery to run page-level actions:

- **Refetch:** Reloads the current gallery.
- **Review:** Sends the gallery's files to the [review queue](./review-queue).
- **More → Show files:** Shows or hides **Inbox**, **Archived**, **Trashed**, and **Permanently deleted** files in the current gallery. Changes apply for the current session and survive page refetches; use **Hide all**, **Show all**, or **Reset to default** to adjust quickly.
- **More → Show hidden files:** Appears when you have hidden files from the current view with **Hide from view**. Select it to restore hidden files.
- **More → Load all metadata:** Loads metadata for every file in the gallery so tags sidebar counts, status filtering, and namespace sorting cover all files. To do this automatically for all galleries without waiting for scroll, enable **Load all metadata by default** under **Settings → Data → Metadata loading**.

## Tags sidebar

Open the right sidebar in any gallery to see tags from the loaded files.

- Use **Filter tags...** to filter the list by tag name.
- Switch between **Count** and **Namespace** to sort tags by file count or alphabetically by namespace.

![Gallery Tags sidebar sorted by count](../images/feature-guide/gallery-tags-sidebar.avif)

![Gallery Tags sidebar sorted by namespace](../images/feature-guide/gallery-tags-sidebar-namespace.avif)

### Tag actions menu

Select any tag in the sidebar to open its action menu:

- **Copy tag:** Copies the tag text to your clipboard.
- **Search this tag:** Opens a search for that tag, reusing an existing single-tag search if one exists.
- **Current search (on search pages):** Adds (`+tag`), excludes (`-tag`), or removes the tag from the current search.
- **Saved searches (when saved searches exist):** Adds, excludes, or removes the tag in any saved search without leaving the current page.
- **Add to favourites / Remove from favourites:** Toggles the tag in your Hydrus favourite tags. Requires the **Edit file tags** permission.
- **Parents:** Opens a submenu listing the tag's Hydrus parent tags (ancestors), each with its own tag action submenu. Requires the **Edit file tags** permission.
- **Siblings:** Opens a submenu listing the tag's Hydrus sibling tags, each with its own tag action submenu (if you open the menu on an aliased tag, the canonical sibling is marked `ideal`). Requires the **Edit file tags** permission.

![Tag action menu open on a tag in the Tags sidebar](../images/feature-guide/gallery-tag-menu.avif)

## Gallery display settings

Open the **Settings** panel in any gallery, or open **Settings → Appearance → Thumbnail gallery**, to configure the layout and image loading.

### Gallery layout

![Gallery layout settings panel](../images/feature-guide/gallery-settings-layout.avif)

- **Columns:** Sets the minimum and maximum number of columns.
- **Stretch thumbnails to fill columns:** Scales thumbnails up to fill the available column width.
- **Thumbnail width:** Uses your Hydrus thumbnail width (**Hydrus**) or a **Custom** width slider.
- **Show scroll position:** Shows or hides the floating counter in the bottom-right corner of the gallery that displays your current position out of the total files.
- **Spacing:** Sets the gap **Between columns** and **Between rows**.
- **Animation:** Adjusts **Layout transition** and **Entry animation** durations, or turns them off.

### Show files

- **In Settings → Appearance → Thumbnail gallery:** Sets which files (**Inbox**, **Archived**, **Trashed**, **Permanently deleted**) are shown by default in galleries. Status-specific views (**Recently archived**, **Recently trashed**, **Recently inboxed**, **Random inbox**) ignore defaults that would hide their own files.
- **In a gallery's Settings panel:** Overrides **Show files** for the current gallery for the session, with **Hide all / Show all**, **Reset to default**, and **Set as default** buttons.

### Thumbnails and image loading

![Thumbnail and image loading settings panel](../images/feature-guide/gallery-settings-thumbnails.avif)

- **Image background:** Selects **Solid**, **Checkerboard**, or **Average from image** behind transparent images. On **Settings → Appearance**, you can sync this setting with the file viewer.
- **Show footer strip:** Shows or hides the metadata strip below gallery images.
- **Image loading source:**
  - **Thumbnail:** Uses Hydrus thumbnails for all files. Fastest for browsing and uses the least bandwidth.
  - **Optimized:** Balances sharpness and download size for image files. Videos and other non-image files still use Hydrus thumbnails:
    - Images at or below **Optimize images over** (including animated images) load as the original file directly.
    - Static images above **Optimize images over** (or with very large dimensions) request a resized WebP render at your selected **Optimized quality** level when larger than your screen. Static images that already fit your screen fall back to the Hydrus thumbnail.
    - Animated images above **Optimize images over** fall back to the Hydrus thumbnail.
    - Set **Optimize images over** to **Any size** to avoid loading original files directly.
  - **Full size:** Loads the original full-resolution file for all supported image types (including animated images). Uses more bandwidth and memory in large galleries. Videos and other non-image files still use Hydrus thumbnails.
- **Hover zoom:** Enlarges thumbnails slightly on pointer hover, with an adjustable zoom duration.

### Single-column reader layout

To browse comics, manga, or sequential illustrations as a continuous vertical strip:

1. Under **Gallery**, set **Columns** to `1 - 1` and enable **Stretch thumbnails to fill columns**.
2. Under **Thumbnails**, set **Image loading source** to **Full size** (or **Optimized** for lower bandwidth).
3. Optionally disable **Show footer strip** and reduce **Between rows** spacing for an uninterrupted page flow.

![Single-column full-size gallery reader layout](../images/feature-guide/gallery-single-column.avif)

### Thumbnail interaction, ratings, and tags

- **Thumbnail interaction:** Configures primary and secondary click behavior and quick actions display. See [Quick actions](./quick-actions).
- **Ratings:** Sets **Rating overlay source** to **Hydrus** or **Custom** and toggles which rating services appear on thumbnails.
- **Tags sidebar:** Sets the default tag sort order (**Count** or **Namespace**).
