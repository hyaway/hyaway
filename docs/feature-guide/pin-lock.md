# PIN lock

Use **PIN lock** to put a 4-digit lock screen in front of hyAway on the current browser or device.

![PIN lock screen](../images/feature-guide/settings-pin-lock.avif)

## Set up PIN lock

1. Open **Settings → PIN**.
2. Select **Set PIN**.
3. Enter a 4-digit PIN and confirm.

Saving a new PIN locks the current session immediately so you can test the lock screen.

To update or disable the PIN later, return to **Settings → PIN** and select **Change PIN** or **Remove PIN**.

## Locking behavior

- **New sessions:** hyAway prompts for your PIN whenever you open a new browser session.
- **Auto-lock:** Under **Settings → PIN**, choose how long hyAway can remain in the background before locking automatically (`Off`, `0s` for immediate lock, or up to `30 min`).
- **Manual lock:** When a PIN is set, select the **Lock** button next to the hyAway logo in the left sidebar to lock immediately.

## Forgot PIN

Select **Forgot PIN?** on the lock screen, then select **Remove PIN & disconnect**. This removes the PIN, resets your Hydrus API endpoint and keys, clears saved data (default search, saved searches, review queue, and watch history), and reloads the app. Your appearance and limit settings are preserved.

## Privacy note

PIN lock is a client-side privacy screen stored in your browser's local storage, not encryption. Anyone with access to the browser can also bypass it by clearing site data for hyAway.
