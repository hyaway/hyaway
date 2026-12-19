# hyAway

hyAway is a web companion for [hydrus network](https://hydrusnetwork.github.io/hydrus/). Browse and review your files from a phone, tablet, or desktop browser.

🌐 **[hyaway.com](https://hyaway.com)** · Hosted app

🚀 **[Getting started](https://docs.hyaway.com/getting-started)** · Connect to your Hydrus client

🖼️ **[Screenshots](https://docs.hyaway.com/screenshots)** · Take a visual tour

📖 **[Feature guide](https://docs.hyaway.com/feature-guide/)** · Learn how to browse, search, and review files

<p align="center">
  <img src="docs/images/feature-guide/review-swipe-archive.avif" width="29%" alt="Swiping right to archive a file in the review queue">
  <img src="docs/images/feature-guide/gallery-tags-sidebar.avif" width="36%" alt="Gallery with the tags sidebar open">
  <img src="docs/images/feature-guide/search-builder.avif" width="29%" alt="Building an advanced search in the query builder">
</p>

## Features

- **[Review queue](https://docs.hyaway.com/feature-guide/review-queue):** Swipe or use keyboard shortcuts to archive, trash, skip, or undo. Create profiles for tagging and rating files, or combine several actions in one swipe.
- **[Gallery](https://docs.hyaway.com/feature-guide/gallery):** Browse thumbnails with a tags sidebar and rating overlays, or switch to a single column for comics.
- **[Search](https://docs.hyaway.com/feature-guide/search):** Build queries with tag autocomplete, system predicates, and OR groups. Save searches or open the results as Hydrus pages.
- **[File viewer](https://docs.hyaway.com/feature-guide/file-viewer):** Zoom and pan across images, play video and audio, and inspect tags, ratings, notes, and source URLs.
- **[Hydrus pages](https://docs.hyaway.com/feature-guide/pages):** Browse open pages and nested page groups, or create, refresh, and close pages from your browser.
- **[Quick actions](https://docs.hyaway.com/feature-guide/quick-actions):** Add buttons to thumbnails and the file viewer to tag, rate, or find similar files.

## How it works

Your Hydrus client stays running on your computer. hyAway runs in your browser and connects directly to the [Hydrus Client API](https://hydrusnetwork.github.io/hydrus/client_api.html). Even when you use the hosted app, your files don't pass through hyaway.com.

To get started, [enable the API](https://docs.hyaway.com/getting-started), [choose how your device will reach Hydrus](https://docs.hyaway.com/access-methods), then [connect with your endpoint and access key](https://docs.hyaway.com/connect). You can also [self-host hyAway](https://docs.hyaway.com/self-hosting/) with Docker or a static web server.

## Development

### Requirements

- Node.js 24.22.1+ (24.x LTS; project uses `pnpm`)
- A Hydrus client with the Client API enabled

### Quick start

```bash
pnpm install
pnpm dev
```

Then open `http://localhost:3000`. Configure the endpoint + access key under **Settings → Connection**.

### Common commands

```bash
pnpm dev           # Start dev server on port 3000
pnpm build         # Production build
pnpm serve         # Preview the production build
pnpm test          # Run Vitest
pnpm typecheck     # TypeScript check only
pnpm check         # Prettier write + eslint --fix
pnpm storybook     # Component playground on port 6006
```

### Tech stack

- React 19 + TypeScript
- TanStack Router (file-based routing)
- TanStack Query
- Zustand
- Zod (API validation)
- Tailwind CSS v4
- shadcn/ui-style components built on Base UI

### Browser support

Browser support follows the `baseline widely available` policy in `package.json`.
TypeScript uses ES2024 for its target and library declarations, with `noEmit`
enabled. Vite controls bundled syntax through `build.target`, currently its
default Baseline Widely Available target. Library declarations do not provide
runtime polyfills; new API usage must still pass browser compatibility lint.

Duration display uses feature-detected `Intl.DurationFormat` for locale-aware
joining, with the existing unit formatter retained when the API is unavailable
and for negative/non-finite inputs. The narrow `ES2025.Intl` declarations enable
type checking without changing the ES2024 target or adding a runtime polyfill.

### Documentation

See the [developer documentation](.github/docs/README.md) for architecture and project conventions.

## License

[Apache-2.0](LICENSE)
