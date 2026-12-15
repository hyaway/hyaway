# Search

Use **Search** to find files in Hydrus with tags, system predicates, OR groups, custom sort orders, and file domains. Every search is saved automatically so you can return to it later.

## Start a search

1. Open **Search** from the navigation sidebar.
2. Type a tag or system predicate into **Search tags...** and select **Search**.
3. Leave the input empty and select **Search** to open a blank search.

You can also start a search from any tag menu in the tags sidebar or file viewer, or with the **Search by namespace** and **Find similar files** [quick actions](./quick-actions).

![Search index page with saved searches](../images/feature-guide/search-index.avif)

## View and edit a search

On a search page, hyAway shows a compact bar above the results with **Add tag or system predicate**, **+ Add system**, and **+ Add OR group**, followed by the active query tags and sort order.

![Search results page with compact query bar](../images/feature-guide/search-results.avif)

Select **Builder** to expand the full query builder and edit every rule, sort order, and file domain in detail.

![Expanded search query builder](../images/feature-guide/search-builder.avif)

### Add tags and system predicates

- **Tags and favourite tags:** Focus **Add tag or system predicate** to see your Hydrus favourite tags. Type 3 or more characters to search Hydrus tag suggestions with file counts. Prefix a tag with `-` or select the **±** button on a rule to exclude that tag.

![Tag input showing favourite tag suggestions](../images/feature-guide/search-suggestions.avif)

- **System predicates:** Select **+ Add system** (or type `system:` in the input) to filter by inbox or archive status, file size, dimensions, duration, ratings, views, dates, hash, file relationships, or similar files. Categories with an arrow open a nested list of related predicates, and you can type in **Search system fields...** to filter across all levels.

![System predicates multi-level dropdown](../images/feature-guide/search-system-dropdown.avif)

- **OR groups:** Select **+ Add OR group** to group rules that match when any rule in the group matches. Top-level rules always require all rules to match (AND).

### Sort and file domain

Inside the expanded builder:

- **Sort by:** Select a Hydrus sort order or select **namespaces** to sort files by tag namespaces. When **namespaces** is selected, focus the namespace input to select one of your Hydrus **preset namespaces**, or type hyphen-separated namespaces (for example, `creator-series-title`) for a custom sort. Select the direction button next to **Sort by** to switch between ascending and descending order (`a-z` or `z-a` for namespaces).
- **File domain:** Select which Hydrus file service to search, or keep **(default)**.

![Sorting search results by preset tag namespaces](../images/feature-guide/search-namespace-sort.avif)

### Instant search and drafts

- When **Instant** is enabled, hyAway updates results automatically as soon as you change a rule, sort order, or file domain.
- When **Instant** is disabled, your edits stay in a draft. Select **Search** to run the draft, **Reset draft** to discard your edits, or **Clear draft** to empty the query.

## Manage saved searches

All searches appear under **Saved searches** on the **Search** page.

- **Pin:** Pin a search to keep it at the top of the list and prevent automatic hiding.
- **Rename:** Select the edit icon on a search card to rename it.
- **Duplicate or delete:** Open the **⋯** menu on a search card (or **More** in the bottom bar of a search page) to duplicate or delete the search.
- **Sort saved searches:** Use the sort menu above the list to change how saved searches are ordered.
- **Save as default:** Open **More** on a search page and select **Save as default query** to apply that query to every new search.

### Save a search as a Hydrus page

Frequently viewed searches load faster when saved as a Hydrus page.

1. Open the **⋯** menu on a search card, or open **More** in the bottom bar of a search page.
2. Select **Save as page** to create a matching page in the default `hyAway` folder in Hydrus, or select **Save as page in...** to select a specific Hydrus page group.

## Search retention and cleanup

Open the **Settings** panel on the **Search** page, or open **Settings → Search → Saved searches**, to manage automatic hiding and cleanup of saved searches.

![Search retention and deletion settings](../images/feature-guide/search-retention-settings.avif)

### Automatic retention

- **Hide after:** Moves unpinned searches that you have not opened or edited for the selected number of days into the collapsible **Hidden searches** section on the **Search** page. Pinned searches are never hidden. Set to **Never** to disable automatic hiding.
- **Delete hidden after:** Automatically deletes searches after they have remained in **Hidden searches** for the selected number of days. Set to **Never** to keep hidden searches until you delete them manually.

### Manual cleanup

Under **Delete searches**, you can remove saved searches in bulk:

- **Hidden searches:** Deletes only searches currently in **Hidden searches**.
- **Unpinned searches:** Deletes all unpinned searches, whether visible or hidden.
- **All saved searches:** Deletes every saved search, including pinned searches.

## Other search settings

You can adjust additional search defaults in **Settings** or from the **Settings** panel on search pages:

- **Instant search by default:** Enables **Instant** automatically when you open a search page.
- **Open builder by default:** Opens search pages with the query builder expanded.
- **Default query:** Sets the starting tags and system predicates added to every new search.
- **Load all metadata for namespace sort:** Automatically loads metadata for all files whenever a search uses namespace sorting (under **Settings → Gallery → Metadata loading**).
- **Delete search after saving as page:** Removes the saved search in hyAway after creating the matching Hydrus page.
