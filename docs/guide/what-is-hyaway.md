# What is hyAway?

hyAway is a companion web interface for browsing and reviewing files from your [hydrus network](https://hydrusnetwork.github.io/hydrus/) client.

## Why hyAway?

Hydrus is a powerful media management application, but its desktop-only interface is not ideal for casual browsing, especially on mobile devices or when you are away from your main computer.

hyAway gives you a responsive, touch-friendly interface for everyday browsing and triage:

- **[Review queue](../feature-guide/review-queue):** Process files one at a time with swipe gestures, keyboard shortcuts, custom swipe action profiles, tag and rating actions, undo, and a results breakdown.
- **[Gallery](../feature-guide/gallery):** Browse responsive masonry galleries with rating overlays, metadata footer strips, image optimization, single-column reader layout, and a tags sidebar.
- **[File viewer](../feature-guide/file-viewer):** View images, videos, and audio with inline, theater, and fullscreen modes, zoom and pan, metadata, ratings, notes, URLs, and viewing statistics.
- **[Search](../feature-guide/search):** Build searches with favourite tags, autocomplete, system predicates, OR groups, Hydrus and namespace sorting, saved searches, and saving searches as Hydrus pages.
- **[Pages](../feature-guide/pages):** Browse and filter open Hydrus media pages and nested page groups, focus or refresh remote pages, and create or close pages.
- **[Quick actions](../feature-guide/quick-actions), [Ratings](../feature-guide/ratings), [Scratchpad](../feature-guide/scratchpad), [Watch history & statistics](../feature-guide/watch-history), and [PIN lock](../feature-guide/pin-lock):** Customize thumbnail buttons and click actions, manage rating overlays and read-only services, collect files in a scratchpad page, track local and Hydrus viewing stats, and add a local PIN lock screen.

All without installing anything on your phone or tablet. [Read the Feature guide →](../feature-guide/) | [See screenshots →](../screenshots)

## How it works

hyAway is a static web app that runs entirely in your browser. It connects directly to your Hydrus client's [Client API](https://hydrusnetwork.github.io/hydrus/client_api.html). There is no server in the middle.

Your browser (running hyaway.com) makes API calls directly to your Hydrus client on your computer. Your files and data stay on your computer. hyAway provides a different interface to view and manage them.

## Two ways to use it

Not sure which one fits your situation? Start with the [common scenarios](#common-scenarios) picker.

### Use the hosted app

The easiest way to get started. Visit [hyaway.com](https://hyaway.com) and connect to your Hydrus client.

- No installation required
- Always up to date
- [Works offline](../access-methods#using-hyaway-without-internet)
- Works from any device with a browser

### Self-host your own instance

Run hyAway on your own server or home network.

- Full control over the deployment
- Works offline or on isolated networks
- Customize to your needs

See [Self-hosting](../self-hosting/) for Docker and local deployment options.

## Common scenarios

| I want to...                                        | Go here                                                                        |
| --------------------------------------------------- | ------------------------------------------------------------------------------ |
| **Use hyAway on the same computer as Hydrus**       | [Access methods →](../access-methods#same-machine)                             |
| **Use hyAway on my phone/tablet (recommended)**     | [Access methods (Tailscale) →](../access-methods#remote-access-with-tailscale) |
| **Use hyAway on my phone/tablet on the same Wi‑Fi** | [Access methods (LAN, advanced) →](../access-methods#local-network-wi-fi-lan)  |
| **Connect (endpoint + key)**                        | [Connect to Hydrus →](../connect)                                              |
| **Explore features**                                | [Feature guide →](../feature-guide/)                                           |
| **Self-host hyAway**                                | [Self-hosting →](../self-hosting/)                                             |

## Get started

Ready to try it?

1. [Enable the Hydrus API](../getting-started): Configure your Hydrus client
2. [Choose an access method](../access-methods): Same machine or remote access
3. [Connect to Hydrus](../connect): Enter your endpoint and access key

Or open [hyaway.com](https://hyaway.com) directly if you are on the same machine as Hydrus.

---

**[Feature guide](../feature-guide/)**: Explore hyAway features | **[Screenshots](../screenshots)**: See hyAway in action | **[Changelog](../changelog)**: Latest features and improvements
