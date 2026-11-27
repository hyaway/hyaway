# CSS Patterns

> **Status**: Active pattern used throughout the codebase

## Overview

This document covers CSS patterns for animations, transitions, and using CSS custom properties to avoid unnecessary React re-renders.

## Drag-and-drop cascade layer

`src/styles.css` declares the `dnd-kit` layer before Tailwind's layers so the
drag feedback plugin's top-layer popover resets do not override component
backgrounds, borders, or spacing. Quick-action drag handles scope `touch-none`
to the handle, leaving scrolling and form interactions available elsewhere.

## Compact Video Controls

Video.js's Compat CSS and base control styling are installed unchanged from
its Shadcn registry. Application controls are inserted into the existing
control groups; fullscreen, PiP, casting, and fit actions live in the existing
Settings menu. Quick actions, Theater, and Settings share that order on video
and audio. The quick-action menu uses the stationary trigger and
seek-target geometry to open above the timeline, with a 4px gap; non-player
quick-action menus keep their existing positioning. Audio volume remains
visible, while speed and fullscreen live in Settings. Ratings and file-state badges do not move. The default control
row and documented controls-before-start option are retained.
Marker classes identify the controls and timeline for swipe exclusion without
changing their appearance. No custom button shapes, touch sizing, caption
offsets, or skin theme tokens are applied.

Vite excludes Lightning CSS's `LightDark` and `DirSelector` rewrites, as
recommended by Video.js, so the skin's own color and direction fallbacks
survive minification. Registry source retains its documented CSS requirements;
see Video.js's Browser support guide before targeting older engines.

## Immersive Viewer Scroll Locking

The persistent media-swipe boundary sets `data-media-immersive` in theater and
fullscreen modes, independently of whether it contains an image, video, or audio.
In `src/styles.css`, `body:has([data-media-immersive])` disables page scrolling
and `html:has([data-media-immersive])` changes `scrollbar-gutter` from `stable` to
`auto`. This prevents a reserved scrollbar gutter from narrowing the immersive
viewport and its viewport-relative dimensions. Returning inline removes the
attribute and restores normal scrolling/gutter behavior without JavaScript
style cleanup. Review's deck and image overlays retain their existing selectors.

## Pixel-Snapped Thumbnail Positioning

Thumbnail gallery translations and heights use CSS `round(nearest, value, step)`
with a `1 / window.devicePixelRatio` pixel step (falling back to DPR 1 when
missing, non-finite, or non-positive). This keeps container-relative lane
positions responsive while avoiding fractional compositing offsets and bottom
edges that produce bright seams around translucent hover backgrounds.
Round the absolute virtual-row start before subtracting the gallery scroll margin,
so a gallery top offset also stays aligned at fractional DPR.

## CSS Variables for Settings

### The Problem

When UI settings (like animation durations) are consumed via Zustand hooks inside individual components, every component re-renders when that setting changes:

```tsx
// ❌ Bad: Every ThumbnailGalleryItem re-renders when duration changes
function ThumbnailGalleryItem({ item }) {
  const hoverDuration = useGalleryHoverZoomDuration(); // Zustand subscription
  return (
    <div style={{ transitionDuration: `${hoverDuration}ms` }}>{/* ... */}</div>
  );
}
```

With 100+ visible items, changing a slider causes 100+ re-renders.

### The Solution: CSS Variables at Root

Read settings once at a parent level and pass them down via CSS custom properties:

```tsx
// ✅ Good: Only parent re-renders, children use CSS variables
function ThumbnailGallery({ items }) {
  const hoverDuration = useGalleryHoverZoomDuration();
  const entryDuration = useGalleryEntryDuration();
  const reflowDuration = useGalleryReflowDuration();

  const style = {
    "--gallery-hover-zoom-duration": `${hoverDuration}ms`,
    "--gallery-entry-duration": `${entryDuration}ms`,
    "--gallery-reflow-duration": `${reflowDuration}ms`,
  } as React.CSSProperties;

  return (
    <div style={style}>
      {items.map((item) => (
        <ThumbnailGalleryItem key={item.id} item={item} />
      ))}
    </div>
  );
}

// Child component - no Zustand subscription, uses CSS variable
function ThumbnailGalleryItem({ item }) {
  return (
    <div className="transition-transform duration-(--gallery-hover-zoom-duration)">
      {/* ... */}
    </div>
  );
}
```

### When to Use This Pattern

Use CSS variables for settings when:

- The setting only affects styling (durations, colors, sizes)
- Many sibling components would otherwise subscribe to the same value
- The setting changes frequently (sliders, real-time adjustments)

Keep using hooks directly when:

- The setting affects component logic/behavior (e.g., `enableContextMenu` affects render tree)
- Only a few components use the value
- The value is needed in JavaScript calculations that can't be done in CSS

## Animation Patterns

### Duration Variables

Use CSS custom properties for animation durations, defined at appropriate scope:

```tsx
// Parent sets the variable
<div style={{ "--gallery-entry-duration": `${entryDuration}ms` }}>
  // Children consume via Tailwind
  <img className="transition-opacity duration-(--gallery-entry-duration)" />
</div>
```

### Tailwind Arbitrary Duration Syntax

Reference CSS variables in Tailwind using the `duration-(--var)` syntax:

```tsx
// Using CSS variable for duration
className = "duration-(--gallery-hover-zoom-duration)";

// Combining with transition properties
className =
  "transition-[scale] duration-(--gallery-hover-zoom-duration) ease-in-out";
```

### Computed Durations with CSS calc()

For durations that need runtime scaling, use CSS `calc()`:

```tsx
// Parent sets base duration
<div style={{ "--gallery-reflow-duration": `${reflowDuration}ms` }}>
  // Child sets multiplier and uses calc in className
  <li
    style={{ "--reflow-duration-multiplier": laneDistance }}
    className="duration-[calc(var(--gallery-reflow-duration)*var(--reflow-duration-multiplier))]"
  />
</div>
```

### Disabling Animations

When animation duration is 0, CSS `duration-0` naturally disables the animation. No conditional class logic needed:

```tsx
// ✅ Good: Works automatically
className="transition-transform duration-(--gallery-reflow-duration)"

// ❌ Avoid: Unnecessary conditional
className={duration > 0 ? "transition-transform" : "transition-none"}
```

### Hidden Gallery Tile Exits

The virtualized gallery uses Motion's `AnimatePresence` in its default simultaneous
mode. A nested opacity-only motion layer fades hidden files while the outer tile
keeps its existing CSS transform positioning. Pass current hidden IDs through
presence `custom` data so ordinary virtualization removals have zero exit duration.
Exiting tiles must become inert and unregister keyboard targets immediately.
Reduced motion and a zero reflow duration skip the fade; no layout slot is retained.

### Decorative Transforms During Gestures

Use independent CSS `translate` and `scale` properties for pointer-driven movement and decorative growth, leaving rotation on `transform`. Avoid additive `transform` animations here: Chromium falls them back to the main thread, which can pause growth during routing. Synchronized incoming/outgoing media cards share a start time, duration, and easing. Cancel animations on cleanup and respect reduced motion.

### Reserving Contained Media Size

For a fixed-size media preview, `@container-size` on the preview canvas exposes both `cqw` and `cqh`. Given metadata dimensions `w` and `h`, reserve a contained image box before loading with `width: min(wpx, 100cqw, (w / h * 100)cqh)` and `height: min(hpx, 100cqh, (h / w * 100)cqw)`. This preserves aspect ratio, avoids upscaling, and keeps image-only backgrounds from collapsing before decode. Use size containment only on a canvas whose width and height are already determined; audio thumbnails and video natural/fill layouts retain their existing sizing.

### Image Blurhash Underlays

Keep fitted blurhash placeholders at `z-0` below the image at `z-10`. Let browser-rendered pixels appear during loading and decoding; remove the underlay as soon as decoding completes without animating placeholder removal, filtering the main image, or animating the image's opacity.

For image viewers (`ImageSwipePreview` and `ReviewImageViewer`), `useDelayedBlurhashReveal` delays mounting and decoding `BlurhashCanvas` by 150 ms so fast/cached navigations skip the blurhash entirely. Once revealed, `motion-safe:animate-blurhash-reveal-pulse` fades the canvas in over 450 ms (`--blurhash-reveal-duration`) while running the two-second brightness pulse (`100%` to `95%`). Same-commit preview-to-active handoffs share a ref-counted timeline and apply negative `--blurhash-reveal-delay` and `--blurhash-pulse-delay` CSS variables so fade and pulse continue seamlessly across remounts. Error fallbacks render immediately without fade or pulse, and reduced motion disables both animations (rendering statically at `opacity: 1` after the 150 ms delay). Video placeholders keep immediate `motion-safe:animate-blurhash-pulse`.

### Entry Animations with `starting:`

Use Tailwind's `starting:` variant for entry animations instead of raw CSS `@starting-style`. This applies initial styles that animate to final values when the element enters the DOM.

```tsx
// ✅ Good: Tailwind starting: variant
className = "starting:opacity-0 starting:scale-98 transition-[opacity,scale]";

// ❌ Avoid: Raw CSS @starting-style (less readable, not composable)
```

**How it works:**

1. `starting:opacity-0 starting:scale-98` - Initial state when element enters DOM
2. `transition-[opacity,scale]` - Properties to animate
3. Browser automatically animates from starting state to final state

**Common patterns:**

```tsx
// Fade in
className = "starting:opacity-0 transition-opacity";

// Fade in + scale up
className = "starting:opacity-0 starting:scale-95 transition-[opacity,scale]";

// Slide in from below
className =
  "starting:opacity-0 starting:translate-y-2 transition-[opacity,transform]";
```

**Combine with duration variables:**

```tsx
className =
  "starting:opacity-0 starting:scale-98 transition-[opacity,scale] duration-(--gallery-entry-duration)";
```

**Note:** The `starting:` variant requires browser support for `@starting-style` (Chrome 117+, Safari 17.5+, Firefox 129+). For older browsers, elements will simply appear without animation.

## Gallery-Specific Variables

The thumbnail gallery defines these CSS variables at the gallery root:

| Variable                        | Purpose                       | Set In                   |
| ------------------------------- | ----------------------------- | ------------------------ |
| `--gallery-reflow-duration`     | Column reflow animation       | `thumbnail-gallery.tsx`  |
| `--gallery-entry-duration`      | Thumbnail fade-in             | `thumbnail-gallery.tsx`  |
| `--gallery-hover-zoom-duration` | Hover scale animation         | `thumbnail-gallery.tsx`  |
| `--thumbnail-hover-scale`       | Hover scale factor (per-item) | `thumbnail-gallery-item` |
| `--reflow-duration-multiplier`  | Lane distance scaling         | `thumbnail-gallery-item` |

### Variable Scope

- **Gallery root**: Animation duration settings (shared across all items)
- **Individual items**: Scale factors, multipliers (unique per item based on position)

## Best Practices

1. **Prefer CSS over inline styles** - Use Tailwind classes with CSS variables over `style` props when possible

2. **Memoize style objects** - When using CSS variables in style props, memoize to prevent object recreation:

   ```tsx
   const galleryStyle = useMemo(
     () => ({
       "--gallery-reflow-duration": `${reflowDuration}ms`,
     }),
     [reflowDuration],
   );
   ```

3. **Name variables by scope** - Prefix with component scope: `--gallery-*`, `--sidebar-*`, `--viewer-*`

4. **Document non-obvious variables** - If a child component expects a CSS variable from a parent, document the dependency

5. **Use semantic names** - `--gallery-hover-zoom-duration` not `--dur1`

## Related Documentation

- [Responsive Design](./responsive-design.md) - Breakpoints and container queries
- [Thumbnail Gallery](../features/thumbnail-gallery.md) - Gallery implementation details
- [Settings Architecture](../settings-architecture.md) - How settings are stored and consumed
