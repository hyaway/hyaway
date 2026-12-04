# Pages

Use **Pages** to browse open media pages from your Hydrus client, filter across nested page groups, and control remote pages in Hydrus.

## Pages index

Open **Pages** from the left sidebar to see all open Hydrus media pages as thumbnail preview cards. Each card shows a preview grid of the page's files, the remaining file count, and its parent page group path.

![Pages index filtered by name with Last opened card](../images/feature-guide/pages-index.avif)

### Filter and browse pages

- **Filter pages:** Type in the search box at the top to filter media pages and page groups by name. Matching text is highlighted on each card.
- **Last opened page:** When enabled, hyAway places a **Last opened** shortcut card at the start of the grid for the page you opened most recently.
- **Pages tree sidebar:** Open the right sidebar on **Pages** to browse the full Hydrus page hierarchy as a collapsible tree. Filtering in the search box also filters the tree.

![Pages tree sidebar showing nested Hydrus page groups](../images/feature-guide/pages-tree-sidebar.avif)

- **Refetch:** Select **Refetch** in the bottom bar to reload the list of open pages from Hydrus.

### Create a page of pages

1. Select **More** in the bottom bar on **Pages**.
2. Select **New page of pages**.
3. Select **(new page here)** to create a top-level page group, or open an existing page group to nest the new group inside it.
4. Enter a name and confirm.

Creating pages requires **Hydrus v676 or newer** and the **Manage pages** permission.

## Viewing a Hydrus page

Select any card on **Pages** to open its files in a thumbnail gallery. The parent page group path appears above the title. Select any segment in that path to return to **Pages** filtered to that group.

![Hydrus page detail gallery with More menu open](../images/feature-guide/pages-detail.avif)

### Page actions

Use the bottom bar on a Hydrus page to run actions:

- **Refetch:** Fetches the page's current file list from Hydrus into hyAway again without changing the page in Hydrus. Use this to sync with changes already on the page.
- **Review:** Loads the page's files into the [review queue](./review-queue).
- **More → Refresh remote:** Triggers a page refresh inside your Hydrus client (such as re-running a search page query or re-shuffling a random sort), then reloads the list in hyAway. If the page is still searching in Hydrus, hyAway checks automatically until it finishes loading.
- **More → Focus remote:** Brings the page tab into focus inside your desktop Hydrus client.
- **More → Close page:** Closes the page in Hydrus and returns to **Pages**. Requires **Hydrus v696 or newer** and the **Manage pages** permission.

## Pages settings

Open the **Settings** panel on **Pages**, or open **Settings → Appearance → Pages display**, to configure how pages behave:

- **Friendly URLs:** Uses readable page slugs in URLs instead of full Hydrus page keys.
- **Last opened page:** Shows or hides the **Last opened** shortcut card on **Pages**.
- **Layout:** Sets the minimum and maximum column count, card width, whether cards stretch to fill columns, and whether the scroll position badge is shown.
- **Spacing:** Adjusts the gap between columns and rows.
