# File viewer

Select a file in any gallery, Hydrus page, or search result to open its file page. The file page displays the media viewer at the top and metadata, ratings, notes, URLs, and viewing statistics below.

![Inline image viewer on a file page](../images/feature-guide/file-viewer-inline.avif)

## Supported media types

- **Images:** Displays standard web images and Hydrus-rendered image project files (PSD and Krita).
- **Video and audio:** Uses an embedded media player with playback, seek, volume, theater, fullscreen, and quick action controls.

![Embedded video player on a file page](../images/feature-guide/file-viewer-video-player.avif)

- **Other file types:** Shows a fallback card with a direct link to open or download the original file.
- **Permanently deleted files:** Shows a deleted file placeholder alongside any remaining metadata.

## Viewing and zooming images

- **Inline view:** Fits the image into the page with status badges in the top-left corner and rating overlays in the top-right corner.
- **Theater mode:** Fills the browser window with the media viewer. Press `T` or select the theater button to toggle theater mode, and press `Escape` to return to inline view.

![Theater mode image viewer](../images/feature-guide/file-viewer-expanded.avif)

- **Fullscreen mode:** Opens the viewer in native browser fullscreen. Press `F` or select the fullscreen button to toggle it.
- **Zoom and pan:** In theater or fullscreen mode, pinch or scroll to zoom, drag to pan, or use the keyboard shortcuts below. When **Ask Hydrus to resize preview image to fit screen** is enabled, zooming in or expanding loads higher-resolution detail automatically.
- **Swipe between files:** When opened from a gallery, page, or search result, swipe horizontally on an unzoomed image or select **Previous** and **Next** in the bottom bar to step through adjacent files.

### Keyboard shortcuts

| Key               | Action                                                                 |
| ----------------- | ---------------------------------------------------------------------- |
| `[` / `]`         | Open the previous or next file in the current gallery, page, or search |
| `T`               | Toggle theater mode                                                    |
| `F`               | Toggle fullscreen mode                                                 |
| `Escape`          | Exit theater mode                                                      |
| `B`               | Cycle image background (**Solid**, **Checkerboard**, **Average**)      |
| `Z`               | Toggle inline expanded height, or toggle `100%` vs. fit-to-screen zoom |
| `+` / `=` and `-` | Zoom in or out (in theater or fullscreen mode)                         |
| `0`               | Reset zoom to fit-to-screen (in theater or fullscreen mode)            |
| `Arrow keys`      | Pan the image when zoomed in                                           |

## File details and tags

Scroll below the viewer to inspect and edit file details:

![File metadata and ratings sections](../images/feature-guide/file-viewer-details.avif)

- **Status badges:** Shows whether the file is in inbox, archived, trashed, or permanently deleted.
- **File metadata:** Displays dimensions, file size, audio indicator, file ID, hash, MIME type, file type, and extension.
- **Ratings:** Displays all Hydrus rating services (like/dislike, numerical, and increment/decrement). You can edit ratings directly when your API key has the **Edit file ratings** permission.
- **Notes:** Displays Hydrus file notes. Expand or collapse notes individually, or open them expanded by default in settings.
- **Known URLs:** Lists URLs associated with the file in Hydrus.
- **Viewing statistics:** Shows Hydrus view count, total view time, and last-viewed time across viewing contexts.
- **Tags sidebar:** Open the right sidebar to browse, filter, and sort the file's tags by **Basic** or **Namespace**, or open any tag's action menu.

![File tags sidebar and tag action menu](../images/feature-guide/file-viewer-tags-menu.avif)

## File actions

Use the bottom bar to navigate and act on the file:

- **Previous / Next:** Steps to the previous or next file when viewing from a gallery, page, or search.
- **Quick actions (⚡):** Available inside the viewer controls when you have configured [quick actions](./quick-actions).
- **More:** Opens file management and opening actions (**Archive / Unarchive**, **Trash / Undelete**, **Add to scratchpad**, **Open original file**, **Open thumbnail**, **Download**, and **Refetch**).

## Viewer settings

Open the **Settings** panel on any file page, or open **Settings → Appearance → Media viewer** and **File details**:

![File viewer settings panel](../images/feature-guide/file-viewer-settings.avif)

### Media viewer

- **Display:** Enable **Open images expanded** or **Open videos expanded** to launch directly into theater mode.
- **Image background:** Select **Solid**, **Checkerboard**, or **Average from image**. Enable **Fill canvas with background** to extend the background across the full viewer canvas.
- **Preview loading:** Enable **Ask Hydrus to resize preview image to fit screen** to load a resized preview first at your selected **Resized image quality**. Expanding or zooming in loads higher-resolution detail automatically.
- **Video & Audio:** Enable or disable **Start automatically**, **Start with sound**, and **Loop by default** for video and audio playback. You can also toggle looping for the current video or audio file from the player's overflow settings menu.

### File details

- **Open notes expanded:** Opens file notes expanded by default.
- **File tags:** Sets the default file tags sort order (**Basic** or **Namespace**).
