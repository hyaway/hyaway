# Quick actions

Quick actions are reusable file actions that you configure once and use across hyAway. You can also control how quick actions appear on gallery thumbnails and assign actions to thumbnail clicks.

## Configure quick actions

You can configure quick actions in two locations:

- **Settings → Appearance → Quick actions**
- The **Settings** panel in any gallery, file viewer, or review queue, under **Quick actions**

![Quick actions settings panel](../images/feature-guide/quick-actions-settings.avif)

### Add a quick action

1. Select **Add quick action**.
2. Open a category in the menu and select an action.
3. If the action has options, configure the fields that appear below the picker.

### Reorder or remove a quick action

- To reorder an action, drag the grip handle on the left side of the row.
- To change an action, select its picker and select a different action.
- To remove an action, select the **×** button on the right side of the row.

## Available actions

Quick actions are grouped into three categories.

### Ratings & tags

| Action                  | Description                                                                                       | Options                                                                                        |
| ----------------------- | ------------------------------------------------------------------------------------------------- | ---------------------------------------------------------------------------------------------- |
| **Quick rate**          | Applies a preset rating change to the file.                                                       | Rating service and target value (like/dislike, numerical value, or increment/decrement delta). |
| **Pick rating**         | Opens a rating picker for the file.                                                               | Rating service.                                                                                |
| **Quick tag**           | Adds or removes preset tags on the file.                                                          | Local tag service, operation (add or remove), and tag list.                                    |
| **Show file tags**      | Opens the tags sheet in galleries, or opens the tags sidebar in the file viewer and review queue. | None.                                                                                          |
| **Search by namespace** | Creates a search from the file tags in one namespace.                                             | Namespace, match mode (**Any (OR)** or **All (AND)**), and **Open search** switch.             |
| **Find similar files**  | Searches for visually similar files in Hydrus.                                                    | Similarity distance.                                                                           |

### File management

| Action                  | Description                                                                                     |
| ----------------------- | ----------------------------------------------------------------------------------------------- |
| **Archive / Unarchive** | Moves an inbox file to the archive, or returns an archived file to the inbox.                   |
| **Trash / Undelete**    | Moves the file to trash, or restores a trashed file.                                            |
| **Add to scratchpad**   | Adds the file to the [Hydrus scratchpad page](./scratchpad).                                    |
| **Hide from view**      | Removes the file from the current gallery view. This action does not modify the file in Hydrus. |

### Open & download

| Action                      | Description                                                                               |
| --------------------------- | ----------------------------------------------------------------------------------------- |
| **Open details**            | Opens the file in the file viewer.                                                        |
| **Open details in new tab** | Opens the file viewer in a new browser tab. This option is hidden in standalone PWA mode. |
| **Open original file**      | Opens the original file URL.                                                              |
| **Open thumbnail**          | Opens the thumbnail image URL.                                                            |
| **Download**                | Downloads the file to your device.                                                        |

## Where quick actions appear

Your configured quick actions automatically appear in the following views:

- **Thumbnail galleries:** Displayed on or below each thumbnail according to the [Quick actions display](#quick-actions-display) setting.
- **Thumbnail context menu:** Shown at the top of the right-click menu. When you configure 1 or 2 actions, hyAway lists them directly. When you configure 3 or more actions, hyAway groups them in a **Quick actions** submenu.
- **File viewer:** Shown under the bolt (**⚡**) button in the viewer controls and video player bar. **Open details** and **Hide from view** are omitted because they do not apply here.
- **Review queue:** Shown under the bolt (**⚡**) button on review cards. **Hide from view** is omitted here.
- **Filmstrips:** Uses the gallery display mode, but collapses multi-button bars into a single menu button to fit narrow filmstrip thumbnails.

## Thumbnail interaction settings

You can change how quick actions display on thumbnails and what happens when you click or right-click a thumbnail in two locations:

- **Settings → Appearance → Thumbnail gallery → Thumbnail interaction**
- The **Settings** panel in any gallery, under **Thumbnail gallery → Thumbnail interaction**

![Thumbnail interaction settings panel](../images/feature-guide/thumbnail-interaction-settings.avif)

## Quick actions display

The **Quick actions display** setting controls how configured quick actions appear on gallery thumbnails. If no quick actions are configured, hyAway does not show any quick action controls.

### On thumbnail

| Mode                          | Behavior                                                                                                                                             |
| ----------------------------- | ---------------------------------------------------------------------------------------------------------------------------------------------------- |
| **Hover overlay** _(default)_ | Shows an action button bar at the bottom of the thumbnail on pointer hover or keyboard focus. On touch devices without hover, the bar stays visible. |
| **Hover overlay · menu**      | Shows a single menu bar at the bottom of the thumbnail on pointer hover or keyboard focus.                                                           |
| **Overlay**                   | Always shows the action button bar at the bottom of the thumbnail.                                                                                   |
| **Overlay · menu**            | Always shows a single menu bar at the bottom of the thumbnail.                                                                                       |
| **Floating menu button**      | Always shows a bolt (**⚡**) button in the bottom-right corner of the thumbnail.                                                                     |

![Overlay quick actions display mode](../images/feature-guide/quick-actions-display-overlay.avif)

![Floating menu button quick actions display mode](../images/feature-guide/quick-actions-display-floating.avif)

### Below thumbnail

| Mode                       | Behavior                                                                                                                                       |
| -------------------------- | ---------------------------------------------------------------------------------------------------------------------------------------------- |
| **Footer**                 | Reserves a dedicated bar below the thumbnail for action buttons so the buttons do not cover the image.                                         |
| **Footer · menu**          | Reserves a dedicated bar below the thumbnail with a single menu button.                                                                        |
| **File info strip · menu** | Places the bolt (**⚡**) menu button inside the thumbnail metadata strip. Requires **Show footer strip** (under **Thumbnails**) to be enabled. |

![Footer quick actions display mode](../images/feature-guide/quick-actions-display-footer.avif)

![File info strip menu quick actions display mode](../images/feature-guide/quick-actions-display-strip.avif)

### Hidden

| Mode       | Behavior                                                                                                                                                                               |
| ---------- | -------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| **Hidden** | Hides all quick action buttons on thumbnails. Quick actions remain available through the context menu, an **Open quick actions** click binding, the file viewer, and the review queue. |

### Button overflow

Multi-button modes (**Hover overlay**, **Overlay**, and **Footer**) show up to 5 button slots across a thumbnail, depending on its width.

When you configure more actions than fit in the thumbnail width, hyAway replaces the last slot with a **⋯** button. Select **⋯** to open the remaining quick actions in a menu.

### Filmstrip behavior

In filmstrips, thumbnails are narrower than in standard galleries. When you use a multi-button mode (**Hover overlay**, **Overlay**, or **Footer**), filmstrips automatically use the matching combined menu mode (**Hover overlay · menu**, **Overlay · menu**, or **Footer · menu**).

## Primary and secondary actions

Under **Click behavior**, you can assign an action to the primary and secondary thumbnail interactions.

### Primary action

The **Primary action** runs when you left-click or tap a thumbnail.

- **Default:** **Open details**
- **Available choices:** **Open details**, **No action**, **Open context menu**, **Open quick actions**, or any action from **Ratings & tags**, **File management**, or **Open & download**.

When you change **Primary action** to any choice other than **Open details**, hyAway adds **Open details** to the thumbnail context menu so you can still open the file viewer.

### Secondary action (right-click)

The **Secondary action (right-click)** runs when you right-click a thumbnail.

- **Default:** **Open context menu**
- **Available choices:** **Open context menu**, **Open quick actions**, **Browser context menu**, or any action from **Ratings & tags**, **File management**, or **Open & download**.

Select **Browser context menu** to restore your browser's native right-click menu on thumbnails.

![Thumbnail right-click context menu](../images/feature-guide/thumbnail-context-menu.avif)

### Configuring click actions

If you assign a configurable action (**Quick rate**, **Pick rating**, **Quick tag**, **Search by namespace**, or **Find similar files**) to **Primary action** or **Secondary action (right-click)**, its configuration fields appear directly below the picker.
