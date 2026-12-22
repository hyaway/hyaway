# Connect to Hydrus

Connect hyAway to your Hydrus client by setting the API endpoint and access key.

::: tip Prerequisites

1. [Enable the Hydrus Client API](./getting-started#enable-the-hydrus-client-api)
2. Know your endpoint URL (see [Access methods](./access-methods) if you need remote access)

:::

## TL;DR

1. Set endpoint (same machine: `http://127.0.0.1:45869`; Tailscale: `https://my-computer.tail1234.ts.net`)
2. Request/enter access key
3. Press **Check endpoint** / **Check API connection** until both are green

---

## Open connection settings

1. Go to [hyaway.com/settings/connection](https://hyaway.com/settings/connection) (or **Settings → Connection**)
2. If using Tailscale, make sure it's **connected** on your device

---

## Step 1: Set the API endpoint

Enter your endpoint URL:

- **Same machine:** `http://127.0.0.1:45869`
- **Tailscale:** `https://my-computer.tail1234.ts.net` (or `https://my-computer.tail1234.ts.net:45869` if you configured Serve to keep the port). See [Remote access with Tailscale](./access-methods#remote-access-with-tailscale)
- **Local network (Wi‑Fi/LAN, advanced):** `http://192.168.1.50:45869` (see [Local network access](./access-methods#local-network-wi-fi-lan))
- **Custom setup (advanced):** Your reverse proxy or VPN URL

Click **Check endpoint** to verify the connection. You should see the Hydrus and API version numbers.

> **Note:** Your browser may ask for permission to access your local network. This is expected because Tailscale addresses are treated as private network addresses. Click **Allow** to continue.
>
> ![Browser local network access prompt](images/browser-local-network-prompt.png)

![hyAway API endpoint settings](images/hyaway-api-endpoint.png)

---

## Step 2: Get an access key

Choose one of these options:

### Option A: Request a new key (recommended)

**In Hydrus:**

1. Go to **services → review**
2. In the left panel, expand **local** and select **client api**
3. Click **add → from api request**. A dialog appears waiting for the request.

   ![Hydrus waiting for request dialog](images/hydrus-request-from-api.png)

**In hyaway.com:**

4. Click **Request new API access key**

**Back in Hydrus:**

5. A permission approval dialog appears. Review the permissions and click **Apply**.

   ![Hydrus permission approval dialog](images/hydrus-permission-approval.png)

**In hyaway.com:**

6. You'll see **New API access key saved**, and the key is stored automatically.
7. Click **Check API connection** to verify everything works

> **Note:** If you see a "Complete the Hydrus permissions flow" message after checking, make sure you clicked **Apply** in the Hydrus dialog, then click **Check API connection** again.

### Option B: Create a key manually

1. In Hydrus, go to **services → review**, then select **local → client api** in the left panel
2. Click **add → manually**
3. Give the key a name (e.g., "hyAway")
4. Select the permissions you want to grant
5. Copy the 64-character access key
6. Click **Apply** in Hydrus to save the key and permissions
7. In hyaway.com, paste the key and click **Check API connection**

If you already have a key, select it in Hydrus and click **copy api access key**, then paste it into hyAway.

> **Hydrus v686 or older:** Use **services → review services** wherever these instructions say **services → review**.

---

## Step 3: Verify connection

Once configured, you'll see these success messages:

- **Endpoint is valid!**
- **API access key is valid!**
- **Session key is valid!** (when **Use session key for API requests** is enabled)

![Hyaway access key valid card](images/hyaway-access-key-valid.png)

## Step 4: Start browsing

At this point, hyAway should be connected to your Hydrus client and you can start browsing.

Try visiting [Search](https://hyaway.com/search) to build a query, [Pages](https://hyaway.com/pages) to see your Hydrus pages, or [Review queue](https://hyaway.com/review) to start sorting inbox files. See the [Feature guide](./feature-guide/) for a walkthrough of all views and controls.

---

## Permissions reference

hyAway requests these permissions from the [Hydrus Client API](https://hydrusnetwork.github.io/hydrus/client_api.html):

| Permission                 | Required | Purpose                                                                                                   |
| -------------------------- | -------- | --------------------------------------------------------------------------------------------------------- |
| Search for and fetch files | ✓ Yes    | Core functionality: searching, browsing galleries, and viewing files                                      |
| Import and delete files    | Optional | Archive, unarchive, trash, undelete, and review queue file actions                                        |
| Edit file tags             | Optional | Tag autocomplete, favourite tags, tag parents & siblings, quick tag actions, and review swipe tag actions |
| Manage pages               | Optional | View, focus, refresh, create, and close Hydrus pages, and add files to scratchpad                         |
| Manage database            | Optional | Hydrus thumbnail dimensions, namespace colors, and default namespace sorts                                |
| Edit file times            | Optional | Sync watch history and view time to Hydrus, and clear viewing statistics                                  |
| Edit file ratings          | Optional | Set ratings in the file viewer, quick actions, and review swipes                                          |
| Edit file notes            | Optional | Add, edit, and delete file notes                                                                          |

You can grant all permissions or only the ones you need. Features that require an ungranted optional permission degrade gracefully or appear disabled with a tooltip showing the missing permission.

---

## Hydrus version requirements

Keep your Hydrus client up to date for full feature support and Client API security fixes. When you connect, hyAway checks your Hydrus Client API version automatically and shows warnings in **Settings → Connection** if your Hydrus client is missing security updates or features.

---

## Troubleshooting

### hyAway won't open

Close other hyAway tabs and windows. Open [Recovery](https://hyaway.com/recovery/) in the same browser and profile. If you self-host, open `/recovery/` on your own hyAway server. The server must be reachable.

If an older version opens the app instead, force refresh the recovery page.

**App**: Try **Check and apply update** first, then **Reset offline access**. Both keep your saved data.

**User settings**: **Clear preferences** removes all preferences, saved searches, history and review data but keeps your connection settings and PIN. **Remove connection** clears the saved endpoint and keys. **Delete everything** also removes the PIN and cached app files.

### "Connection refused" or "Network error"

- **Check Hydrus is running** and the Client API is enabled
- **Verify the port** is `45869` (or matches your configuration)
- **Check the URL:** Use `https://` for Tailscale URLs
- **Confirm Tailscale is connected** on both your device and home computer

### "403 Forbidden" when requesting access key

- Make sure you have the **"add → from api request"** dialog open in Hydrus
- The dialog must be open _before_ you click the request button in hyaway.com

### "419 Session Expired"

hyAway automatically refreshes expired sessions. If it persists:

- Check that your access key is still valid in Hydrus
- Try **Settings → Connection → Reset connection settings → Reset API values** and reconfigure

### Can't reach Hydrus

**Same machine setup:**

- Confirm Hydrus is running and `http://127.0.0.1:45869` loads in your browser

**Tailscale setup:**

- Confirm `tailscale serve` is running on your home computer
- Verify you're using the correct Tailscale URL (run `tailscale status` to check)
- On the home computer, confirm `http://127.0.0.1:45869` loads in a browser
- Ensure Tailscale is connected on your current device

---

## Security notes

### Access keys vs session keys

- **Access key:** Long-lived secret (treat it like a password). In Hydrus terms, the access key _is the account_.
- **Session key:** Short-lived key derived from the access key. Session keys expire and also reset when the Hydrus client restarts.

You can toggle **Use session key for API requests** under **Settings → Connection → 3. Get a session key**:

- **HTTPS endpoints (for example, Tailscale):** Session keys are **enabled by default**. Your access key is only used to obtain a fresh session key when needed, reducing risk if a request is intercepted.
- **HTTP endpoints (for example, `http://127.0.0.1:45869`):** Session keys are **disabled by default** when you set an `http://` endpoint, though you can still enable them manually.
- **Caching tradeoff:** Disabling session keys lets your browser keep cached images and thumbnails across Hydrus client restarts because image URLs do not change when a session key rotates.

hyAway stores your endpoint and keys in your browser's local storage.

---

## Getting help

- [hyAway GitHub Issues](https://github.com/hyaway/hyaway/issues)
- [hydrus network documentation](https://hydrusnetwork.github.io/hydrus/)
- [Hydrus Client API docs](https://hydrusnetwork.github.io/hydrus/client_api.html)
