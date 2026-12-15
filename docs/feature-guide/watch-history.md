# Watch history & statistics

The **Statistics** section in the left sidebar includes four views for tracking what you have viewed locally in hyAway and in your Hydrus library.

![Watch history gallery](../images/feature-guide/watch-history.avif)

## Views

- **Watch history:** Lists files you opened in hyAway on this device, ordered from most recent to oldest. The thumbnail footer strip shows when you last viewed each file locally.
- **Remote history:** Lists files recently viewed in Hydrus, ordered by Hydrus last-viewed time. The thumbnail footer strip shows the Hydrus last-viewed time.
- **Most viewed:** Lists files with the highest view count in Hydrus. The thumbnail footer strip shows each file's view count.
- **Longest viewed:** Lists files with the longest total view time in Hydrus. The thumbnail footer strip shows each file's total view time.

On **Remote history**, **Most viewed**, and **Longest viewed**, you can select **Open in search** in the bottom bar to copy that view into an editable saved search.

## How view tracking works

### Local watch history

When **Record new views in hyAway** is enabled, opening a file in the file viewer adds it to **Watch history** on this device. Viewing a file that is already in history moves it to the top. Disabling recording keeps your existing entries.

### Syncing views to Hydrus

When **Send new views to Hydrus** is enabled, hyAway sends view counts and view time to Hydrus under the **Client API** viewing context. hyAway uses your Hydrus minimum and maximum view-time settings to decide when to record a view and when to stop counting time.

Syncing to Hydrus requires:

- The **Edit file times** and **Manage database** permissions on your API key.
- File viewing statistics enabled in your Hydrus client.

### Review queue tracking

By default, watch history tracks files opened in the file viewer. To also track files processed in the [review queue](./review-queue), enable **Track watch history** under **Review queue** settings.

## Clearing history and viewing statistics

- **Clear local watch history:** Open **Watch history** and select **More → Clear** in the bottom bar.
- **Clear Hydrus views or view time:** Right-click a thumbnail in **Most viewed** or **Longest viewed** to clear that file's view count or view time in Hydrus. Requires the **Edit file times** permission.

## Settings

### Watch history settings

Open the **Settings** panel on **Watch history**, or open **Settings → Special pages → Watch history**:

- **Record new views in hyAway:** Enables or disables local watch history recording.
- **Max entries:** Sets how many entries to keep locally. Lowering the limit trims older entries.
- **Send new views to Hydrus:** Enables or disables sending view counts and view time to Hydrus.

### Statistics gallery limits

Open the **Settings** panel on **Remote history**, **Most viewed**, or **Longest viewed** (or open **Settings → Special pages → Page limits**) to adjust **Max files** for each view.
