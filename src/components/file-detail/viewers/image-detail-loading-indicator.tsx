// Copyright 2026 hyAway contributors
// SPDX-License-Identifier: Apache-2.0

import { useEffect, useLayoutEffect, useRef, useState } from "react";
import { cn } from "@/lib/utils";

const OUTLINE_CLASS =
  "ring-primary/70 ring-6 ring-inset motion-safe:animate-pulse";
const LOADING_INDICATOR_DELAY_MS = 200;

export function ImageDetailLoadingIndicator({
  fixed = false,
}: {
  fixed?: boolean;
}) {
  const viewportRef = useRef<HTMLDivElement>(null);
  const outlineRef = useRef<HTMLDivElement>(null);
  const [visible, setVisible] = useState(false);

  useEffect(() => {
    const timer = setTimeout(
      () => setVisible(true),
      LOADING_INDICATOR_DELAY_MS,
    );
    return () => clearTimeout(timer);
  }, []);

  useLayoutEffect(() => {
    const viewport = viewportRef.current;
    const outline = outlineRef.current;
    const image = viewport?.parentElement;
    if (!fixed || !viewport || !outline || !image) return;

    let frame = 0;
    const update = () => {
      frame = 0;
      const bounds = viewport.getBoundingClientRect();
      const imageBounds = image.getBoundingClientRect();
      const left = Math.max(bounds.left, imageBounds.left);
      const top = Math.max(bounds.top, imageBounds.top);
      const width = Math.max(
        0,
        Math.min(bounds.right, imageBounds.right) - left,
      );
      const height = Math.max(
        0,
        Math.min(bounds.bottom, imageBounds.bottom) - top,
      );
      outline.style.left = `${left - bounds.left}px`;
      outline.style.top = `${top - bounds.top}px`;
      outline.style.width = `${width}px`;
      outline.style.height = `${height}px`;
      outline.style.display = width > 0 && height > 0 ? "" : "none";
    };
    const schedule = () => {
      if (!frame) frame = requestAnimationFrame(update);
    };
    update();
    const observer = new ResizeObserver(schedule);
    observer.observe(viewport);
    observer.observe(image);
    window.addEventListener("resize", schedule);
    window.addEventListener("scroll", schedule, {
      capture: true,
      passive: true,
    });
    return () => {
      observer.disconnect();
      window.removeEventListener("resize", schedule);
      window.removeEventListener("scroll", schedule, true);
      if (frame) cancelAnimationFrame(frame);
    };
  }, [fixed, visible]);

  if (!visible) return null;

  return (
    <div
      ref={viewportRef}
      role="status"
      aria-label="Loading image detail"
      data-loading-outline={!fixed || undefined}
      className={cn(
        "pointer-events-none z-30",
        fixed
          ? "short:top-(--header-height-short) short:bottom-(--footer-height-short) fixed inset-x-0 top-(--header-height) bottom-(--footer-height) sm:bottom-(--footer-height-sm)"
          : cn("absolute inset-0 rounded-[inherit]", OUTLINE_CLASS),
      )}
    >
      {fixed && (
        <div
          ref={outlineRef}
          data-loading-outline=""
          className={cn("absolute rounded-[inherit]", OUTLINE_CLASS)}
        />
      )}
    </div>
  );
}
