# Ratings

hyAway supports Hydrus like/dislike, numerical, and increment/decrement rating services, using the colors, star shapes, and custom icons configured in Hydrus.

## Supported rating types

- **Like / Dislike:** Set a like, set a dislike, or clear the rating.
- **Numerical:** Choose a star or number value, or clear the rating.
- **Increment / Decrement:** Increase or decrease a numeric counter.

## Where to view and edit ratings

Editing ratings requires the **Edit file ratings** permission on your Hydrus API key. Without it, ratings display as read-only.

- **Thumbnail and viewer overlays:** Displays ratings in the top-right corner of gallery thumbnails and media viewers according to your overlay settings.
- **File viewer:** The **Ratings** section below the media viewer shows edit controls for all editable rating services, plus read-only services when visible in overlays.

![Ratings controls on a file page](../images/feature-guide/file-viewer-details.avif)

- **Thumbnail context menu:** Right-click a thumbnail and open **Ratings** to rate a file without leaving the gallery.
- **Quick actions and thumbnail clicks:** Configure **Quick rate** (apply a preset rating value or counter delta) or **Pick rating** (open a rating picker for one service) under [Quick actions](./quick-actions) or thumbnail primary/secondary click actions.
- **Review queue:**
  - **Footer rating button:** When you enable one or more rating services under **Button in review**, a rating button appears in the review footer. With one service enabled, selecting the button applies or cycles it directly (or opens a picker for large numerical scales). With multiple services enabled, selecting **Rate** opens a popover with all enabled controls.
  - **Swipe actions:** Attach one or more rating changes to **Archive**, **Trash**, or **Skip** in [Review queue](./review-queue) setup.

## Ratings settings

Open **Settings → Appearance → Ratings**, or open the **Ratings** section in the **Settings** panel of any gallery, file viewer, or review queue.

![Ratings settings panel](../images/feature-guide/ratings-settings.avif)

- **Rating overlay source:**
  - **Hydrus:** Follows each rating service's overlay visibility settings configured in Hydrus.
  - **Custom:** Lets you configure **Show overlay** and **Show when unset** per service directly in hyAway.
- **Show overlay:** Displays a rating service on gallery thumbnails and in file viewers. Editable when **Rating overlay source** is set to **Custom**.
- **Show when unset:** Displays the rating in overlays even when the file has no rating yet (or zero for increment/decrement counters).
- **Read-only:** Displays ratings for that service without edit controls, quick actions, or review buttons. Use this for imported or synced score services that you do not want to edit by accident.
- **Button in review:** Chooses which editable rating services appear in the review queue footer button.
- **Orphaned services:** Appears when hyAway has stored settings for a rating service that no longer exists in Hydrus, allowing you to remove those leftover settings.
