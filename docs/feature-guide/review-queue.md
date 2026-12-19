# Review queue

Review files one at a time with swipe gestures, footer buttons, or keyboard shortcuts. You can archive or trash files, [tag or rate them](#secondary-actions-for-tagging-and-rating), or combine these actions in a single swipe.

## Start a review

You can load files into the review queue in two ways:

- Select **Review** in the bottom bar of any gallery, Hydrus page, or search result to review all files in that view.
- Right-click a thumbnail and select **New review from here** to start from that file, or select **Review → Add to review from here** to append files to an active queue.

## Configure swipe actions

You can configure swipe actions in two locations:

- Open **Review queue** when the queue is empty to view the **Swipe Actions** setup screen.
- Open **Settings → Review → Review controls → Swipe actions**.

You cannot edit swipe actions or switch profiles while files are in the queue. Select **Clear** to empty the queue before editing bindings.

![Review queue swipe actions setup](../images/feature-guide/review-setup.avif)

### Default swipe bindings

| Direction       | Default primary action |
| --------------- | ---------------------- |
| **Swipe Left**  | Trash                  |
| **Swipe Right** | Archive                |
| **Swipe Up**    | Skip                   |
| **Swipe Down**  | Undo                   |

### Direction options

Each direction has a required **Primary action**:

- **Archive:** Moves the file from inbox to archive.
- **Trash:** Moves the file to trash.
- **Skip:** Advances without archiving or trashing the file. Any tag or rating actions you attach still run.
- **Undo:** Reverts the previous review decision and returns to that file.

### Action profiles

Use the **Profile** bar at the top of **Swipe Actions** to save different binding setups for different workflows.

- Select the **Profile** dropdown to switch profiles or select **New profile** to create one.
- Select the edit button to rename the active profile.
- Select **⋯** to clone, reset, or delete the active profile.

## Secondary actions for tagging and rating

You can save separate profiles for tagging and rating files. Use **Skip** as the primary action so each swipe applies the tag or rating changes without archiving or trashing the file.

### Set up a review profile

1. While the queue is empty, open **Swipe Actions**, select **Profile → New profile**, and name your profile.
2. Set **Swipe Left** and **Swipe Right** to **Skip**. This replaces the default **Trash** and **Archive** actions for this profile.
3. For each direction, select **+ Tag action** or **+ Rating action**:
   - **Tag action:** Choose **Add** or **Remove**, select a local tag domain, then enter the tag. For example, set **Swipe Right** to add `cat` and **Swipe Left** to remove it.
   - **Rating action:** Choose a rating service. For a like/dislike service, you could set **Swipe Right** to **Like** and **Swipe Left** to **Dislike**. For other services, choose a numerical rating or adjust a counter by **+1** or **−1**. Use the eraser to clear a rating.
4. Leave **Swipe Up** as **Skip** with no secondary actions for files you're unsure about. Keep **Swipe Down** as **Undo** to correct mistakes.

### Combine actions in one swipe

You can attach multiple tag and rating actions to **Skip**, **Archive**, or **Trash**. For example, set **Swipe Right** to **Archive**, add the tag `reviewed`, remove `needs review`, and set your favourites rating to **Like**. One swipe does all four. **Undo** reverses the whole decision, including the tag and rating changes.

## Review files

During an active review, hyAway displays one file at a time with a progress bar at the top and action controls at the bottom.

![Active review queue card](../images/feature-guide/review-active.avif)

You can decide on each file in three ways:

- **Swipe** the card left, right, up, or down.
- **Select** an action button in the bottom bar.
- **Press** a keyboard shortcut.

![Swiping right on a review card to archive](../images/feature-guide/review-swipe-archive.avif)

Additional controls available during review:

- **Rate:** Opens the rating picker for the current file.
- **Quick actions (⚡):** Appears when you have configured [quick actions](./quick-actions).
- **More (⋯):** Opens extra file actions and queue options.
- **Undo:** Reverts the last file action, tag changes, and rating changes, then returns to that file.

### Keyboard shortcuts

| Key                           | Action                |
| ----------------------------- | --------------------- |
| `Left arrow` or `H`           | Swipe left            |
| `Right arrow` or `L`          | Swipe right           |
| `Up arrow` or `K`             | Swipe up              |
| `Down arrow` or `J`           | Swipe down            |
| `Z`, `Ctrl+Z`, or `Backspace` | Undo last decision    |
| `T`                           | Toggle immersive mode |

## Review controls and thresholds

Open the **Settings** panel during review, or open **Settings → Review → Review controls**, to adjust how controls behave:

- **Keyboard shortcuts:** Enables or disables review keyboard shortcuts.
- **Swipe gestures:** Enables or disables drag-to-swipe on review cards.
- **Swipe thresholds:** Adjusts how far you must drag a card in each direction before the action triggers. Enable **Show gesture thresholds** to display threshold lines while dragging.

Under **Review queue** settings (in the review **Settings** panel or **Settings → Review → Review queue**):

- **Track watch history:** Records reviewed files in your watch history.
- **Clear queue:** Empties the current review queue.

## Review results

After you review the last file in the queue, hyAway opens the **Review results** page.

![Review results summary and breakdown](../images/feature-guide/review-results.avif)

The results page shows:

- Total files reviewed and the count for each direction.
- A **Review breakdown** with a filmstrip for each direction that contains files.

Select a direction heading to open its full gallery, or select any thumbnail in a filmstrip to inspect that file in the viewer.
