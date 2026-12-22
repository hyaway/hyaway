# Settings

Open **Settings** from the left sidebar footer to access the settings hub (mobile) or sticky category rail (desktop), organized into **Connection**, **Preferences** (**Theme**, **Gallery**, **Pages**, **Files**, **Search**, **Review**, **Special pages**), and **PIN**. Use the **Find a setting…** search bar to jump directly to any setting.

You can also adjust view-specific settings from the **Settings** button in the top-right corner of individual views (galleries, file viewer, search, pages, and review queue). Individual settings cards include a reset button in their header.

![Appearance settings page](../images/feature-guide/settings-appearance.avif)

## Connection

Configures how hyAway connects to your Hydrus Client API. See [Connect to Hydrus](../connect) for setup details.

- **API endpoint, access key, and session key:** Manage your Hydrus URL, permissions, and whether to use session keys.
- **Reset connection settings:** Select **Reset API values** to clear only the endpoint and keys, or **Reset API values and clear saved data** to also clear your default search, saved searches, review queue, and watch history.

## Preferences

- **Theme** *(on the Settings hub)*: Select **Light**, **Dark**, or **System** (also available from **Switch theme** in the sidebar footer).
- **Gallery:** **Thumbnail gallery**, **Metadata loading**, and **Tags sidebar**. See the [Gallery](./gallery) guide.
- **Pages:** **Pages display**, **Pages URLs**, and **Last opened page**. See the [Pages](./pages) guide.
- **Files:** **Media viewer**, **File details**, **Quick actions**, and **Ratings**. See the [File viewer](./file-viewer), [Quick actions](./quick-actions), and [Ratings](./ratings) guides.
- **Search:** **Search behavior** and **Saved searches**. See the [Search](./search) guide.
- **Review:** **Review queue** and **Review controls**. See the [Review queue](./review-queue) guide.
- **Special pages:** **Watch history**, **Page limits** (sets **Max files** for **Random inbox**, **Max files** and **Timeframe** for **Recently inboxed / archived / trashed**, and **Max files** for **Remote history**, **Most viewed**, and **Longest viewed**), and **Scratchpad**. See the [Watch history & statistics](./watch-history) and [Scratchpad](./scratchpad) guides.

## PIN

Configures the 4-digit privacy lock screen and auto-lock timer. See [PIN lock](./pin-lock).

## App version and updates

The bottom of **Settings** shows your hyAway version and offline status. When an update is ready, **(update available)** beside the version on the home page takes you here.

- **Available offline** means you can reopen hyAway without internet. You still need a connection to your Hydrus client.
- **Preparing offline access…** means the browser is saving the app files.
- **Offline access unavailable**: reconnect to the app host and select **Retry**. If there's no retry button, check that you're using HTTPS or `localhost` and that your browser allows service workers.

Select **Check for updates**. A thumbs-up means hyAway is up to date. A warning triangle means the check failed.

To apply an update now, save your edits and select **Update and reload**. Otherwise, close all hyAway tabs and windows, then reopen the app. Refreshing a single tab may still load the old version.
