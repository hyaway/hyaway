// Copyright 2026 hyAway contributors
// SPDX-License-Identifier: Apache-2.0

import { useMemo, useState } from "react";
import {
  IconChevronRight,
  IconPoint,
  IconPointFilled,
} from "@tabler/icons-react";
import {
  SidebarMenu,
  SidebarMenuItem,
  SidebarMenuLinkButton,
} from "@/components/ui-primitives/sidebar";
import { cn } from "@/lib/utils";
import { usePagesUseFriendlyUrls } from "@/stores/pages-settings-store";
import { usePagesSearchHighlights } from "../-hooks/use-pages-search-highlights";
import { filterPagesTree } from "../-hooks/use-pages-tree-search";
import { HighlightedText } from "./pages-highlighted-text";
import type { MediaPage } from "@/integrations/hydrus-api/models";
import type { PagesTreeNode } from "@/integrations/hydrus-api/queries/manage-pages";

interface PagesTreeViewProps {
  root: PagesTreeNode | null;
  latestPage: MediaPage | null;
  query: string;
  emptyMessage?: string;
}

type PagesTreeRow = {
  node: PagesTreeNode;
  depth: number;
  isGroup: boolean;
};

const sidebarMenuButtonClassName = cn(
  "focus-visible:ring-focus-ring hover:bg-sidebar-accent hover:text-sidebar-accent-foreground active:bg-sidebar-accent active:text-sidebar-accent-foreground data-active:bg-sidebar-accent data-active:text-sidebar-accent-foreground data-open:hover:bg-sidebar-accent data-open:hover:text-sidebar-accent-foreground peer/menu-button group/menu-button relative flex min-h-9 w-full items-center gap-2 overflow-hidden rounded-md px-2 py-1.5 text-left text-sm outline-hidden transition-[width,height,padding] group-has-data-[sidebar=menu-action]/menu-item:pr-10 group-data-[collapsible=icon]:size-10! group-data-[collapsible=icon]:p-2! focus-visible:ring-2 disabled:pointer-events-none disabled:opacity-50 aria-disabled:pointer-events-none aria-disabled:opacity-50 data-active:font-medium [&_svg]:size-5 [&_svg]:shrink-0 [&>span:last-child]:truncate",
);

function buildTreeRows(root: PagesTreeNode | null, expandedKeys: Set<string>) {
  const rows: Array<PagesTreeRow> = [];

  const visit = (node: PagesTreeNode, depth: number) => {
    const isGroup = !node.is_media_page;
    rows.push({ node, depth, isGroup });

    if (!node.pages?.length) {
      return;
    }

    if (isGroup && !expandedKeys.has(node.page_key)) {
      return;
    }

    node.pages.forEach((child) => visit(child, depth + 1));
  };

  if (root) {
    if (root.pages?.length) {
      root.pages.forEach((child) => visit(child, 0));
    }
  }

  return rows;
}

export function PagesTreeView({
  root,
  latestPage,
  query,
  emptyMessage = "No pages found.",
}: PagesTreeViewProps) {
  const useFriendlyUrls = usePagesUseFriendlyUrls();
  const [expandedKeys, setExpandedKeys] = useState<Set<string>>(new Set());
  const groupColorByKey = useMemo(() => {
    const map = new Map<string, string | null>();

    if (!root?.pages?.length) {
      return map;
    }

    const baseHue = 277;
    const baseLightness = 0.59;
    const baseChroma = 0.2;

    const hashString = (value: string) => {
      let hash = 0;
      for (let i = 0; i < value.length; i++) {
        hash = (hash * 31 + value.charCodeAt(i)) % 360;
      }
      return hash;
    };

    const stack: Array<{ node: PagesTreeNode; path: Array<string> }> =
      root.pages.map((node) => ({ node, path: [] }));

    while (stack.length) {
      const current = stack.pop()!;
      const isGroup = !current.node.is_media_page;
      const nextPath = isGroup
        ? [...current.path, current.node.name]
        : current.path;

      if (isGroup) {
        const key = nextPath.join(" / ");
        const mediaCount =
          current.node.pages?.filter((child) => child.is_media_page).length ??
          0;
        const color =
          key && mediaCount > 0
            ? (() => {
                const hueOffset = hashString(key) - 180;
                const hue = (baseHue + hueOffset + 360) % 360;
                return `oklch(${baseLightness} ${baseChroma} ${hue})`;
              })()
            : null;

        map.set(current.node.page_key, color);
      }

      if (current.node.pages?.length) {
        current.node.pages.forEach((child) => {
          stack.push({ node: child, path: nextPath });
        });
      }
    }

    return map;
  }, [root]);

  const { tree: filteredTree, autoExpandKeys } = useMemo(
    () => filterPagesTree(root, query),
    [query, root],
  );

  const effectiveExpandedKeys = useMemo(() => {
    if (!query.trim()) {
      return expandedKeys;
    }
    return new Set([...expandedKeys, ...autoExpandKeys]);
  }, [autoExpandKeys, expandedKeys, query]);

  const rows = useMemo(
    () => buildTreeRows(filteredTree, effectiveExpandedKeys),
    [effectiveExpandedKeys, filteredTree],
  );

  const { registerLabelRef, supportsCustomHighlight } =
    usePagesSearchHighlights({
      query,
      highlightName: "hyaway-pages-search-tree",
    });

  const toggleGroup = (key: string) => {
    setExpandedKeys((prev) => {
      const next = new Set(prev);
      if (next.has(key)) {
        next.delete(key);
      } else {
        next.add(key);
      }
      return next;
    });
  };

  if ((!filteredTree || rows.length === 0) && !latestPage) {
    return (
      <p className="text-muted-foreground px-2 py-3 text-sm">{emptyMessage}</p>
    );
  }

  return (
    <SidebarMenu className="px-1">
      {latestPage ? (
        <SidebarMenuItem
          key={`latest-opened-${latestPage.page_key}`}
          className="mb-1"
        >
          <SidebarMenuLinkButton
            to="/pages/$pageId"
            params={{
              pageId: useFriendlyUrls ? latestPage.slug : latestPage.page_key,
            }}
            size="lg"
            className="border-sidebar-border hover:bg-sidebar-accent data-active:bg-sidebar-accent min-h-10 rounded-md border bg-transparent px-2 py-1.5 text-sm shadow-xs"
          >
            <span className="flex min-w-0 flex-1 flex-col gap-0.5 text-sm">
              <span className="bg-primary text-primary-foreground w-fit rounded-sm px-1.5 py-0.5 text-xs/4 font-medium shadow-xs">
                Last opened
              </span>
              <span
                ref={registerLabelRef(`latest-opened-${latestPage.page_key}`)}
                className="truncate"
              >
                <HighlightedText
                  text={latestPage.name}
                  query={query}
                  useCustomHighlight={supportsCustomHighlight}
                />
              </span>
            </span>
          </SidebarMenuLinkButton>
        </SidebarMenuItem>
      ) : null}
      {rows.map((row) =>
        row.isGroup ? (
          <SidebarMenuItem
            key={row.node.page_key}
            style={{ paddingLeft: `${row.depth * 10}px` }}
          >
            <button
              type="button"
              onClick={() => toggleGroup(row.node.page_key)}
              aria-expanded={effectiveExpandedKeys.has(row.node.page_key)}
              className={cn(sidebarMenuButtonClassName, "gap-1")}
            >
              <IconChevronRight
                className={cn(
                  "text-muted-foreground size-4 transition-transform",
                  effectiveExpandedKeys.has(row.node.page_key) && "rotate-90",
                )}
              />
              {groupColorByKey.get(row.node.page_key) ? (
                <IconPointFilled
                  className="mr-0.5 -ml-2 size-4 shrink-0"
                  style={{
                    color: groupColorByKey.get(row.node.page_key) ?? "",
                  }}
                  aria-hidden="true"
                />
              ) : (
                <IconPoint
                  className="text-muted-foreground mr-0.5 -ml-2 size-4 shrink-0"
                  aria-hidden="true"
                />
              )}
              <span
                ref={registerLabelRef(row.node.page_key)}
                className="truncate"
              >
                <HighlightedText
                  text={row.node.name}
                  query={query}
                  useCustomHighlight={supportsCustomHighlight}
                />
              </span>
            </button>
          </SidebarMenuItem>
        ) : (
          <SidebarMenuItem
            key={row.node.page_key}
            style={{ paddingLeft: `${row.depth * 10}px` }}
          >
            <SidebarMenuLinkButton
              to="/pages/$pageId"
              params={{
                pageId: useFriendlyUrls
                  ? (row.node.slug ?? row.node.page_key)
                  : row.node.page_key,
              }}
            >
              <span
                ref={registerLabelRef(row.node.page_key)}
                className="truncate"
              >
                <HighlightedText
                  text={row.node.name}
                  query={query}
                  useCustomHighlight={supportsCustomHighlight}
                />
              </span>
            </SidebarMenuLinkButton>
          </SidebarMenuItem>
        ),
      )}
    </SidebarMenu>
  );
}
