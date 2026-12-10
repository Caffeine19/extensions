import { useMemo } from "react";
import { HistoryEntry, SearchResult, Tab, Workspace } from "../types/interfaces";
import { useTabSearch } from "./useTabSearch";
import { useBookmarkSearch } from "./useBookmarkSearch";
import { useHistorySearch } from "./useHistorySearch";
import { useCollectionSearch } from "./useCollectionSearch";
import { useWorkspaceSearch } from "./useWorkspaceSearch";

export type AggregateSource = "tab" | "bookmark" | "history" | "collection" | "workspace";

export interface AggregateItem {
  key: string;
  source: AggregateSource;
  /** Every source this row represents (merged rows carry several tags). */
  sources: AggregateSource[];
  title: string;
  url: string;
  date?: Date;
  tab?: Tab;
  workspace?: Workspace;
  entry?: HistoryEntry;
}

const SOURCE_PRIORITY: Record<AggregateSource, number> = {
  tab: 40,
  bookmark: 30,
  history: 20,
  collection: 10,
  workspace: 5,
};

function parseDate(value: unknown): Date | undefined {
  const date = value instanceof Date ? value : new Date(value as string | number);
  return isNaN(date.getTime()) ? undefined : date;
}

function parseEpochSeconds(value: number): Date | undefined {
  // epoch seconds (values above 1e12 are already in milliseconds)
  const date = new Date(value > 1e12 ? value : value * 1000);
  return isNaN(date.getTime()) ? undefined : date;
}

function matchScore(item: AggregateItem, query: string): number {
  const title = item.title.toLowerCase();
  if (title.startsWith(query)) return 300;
  if (title.includes(query)) return 200;
  const terms = query.split(/\s+/).filter(Boolean);
  if (terms.every((term) => title.includes(term))) return 150;
  return 100;
}

// tab/bookmark/history rows that share a URL merge into one row showing every
// matching source tag; collections and workspaces stay standalone
const MERGEABLE_SOURCES: AggregateSource[] = ["tab", "bookmark", "history"];

function normalizeUrlKey(url: string): string {
  return url
    .toLowerCase()
    .replace(/(^\w+:|^)\/\//, "")
    .replace(/^www\./, "")
    .replace(/\/$/, "");
}

/**
 * Filters, scores and orders items from all sources into one ranked list:
 * title-prefix matches first, then title/URL substring matches, then recency,
 * with the source as a tiebreak. Tab/bookmark/history entries sharing a URL
 * become one row whose `sources` lists all of them.
 */
export function rankAggregateItems(items: AggregateItem[], query?: string): AggregateItem[] {
  const trimmed = query?.trim().toLowerCase();
  const terms = trimmed ? trimmed.split(/\s+/) : [];
  const now = Date.now();

  const ordered = items
    .filter((item) => {
      if (!terms.length) return true;
      const haystack = `${item.title} ${item.url}`.toLowerCase();
      return terms.every((term) => haystack.includes(term));
    })
    .map((item) => {
      const match = trimmed ? matchScore(item, trimmed) : 100;
      const ageDays = item.date ? Math.max((now - item.date.getTime()) / 86400000, 0) : Infinity;
      const recency = item.date ? 100 / (1 + ageDays / 30) : 0;
      return { item, score: match + recency + SOURCE_PRIORITY[item.source] };
    })
    .sort((a, b) => b.score - a.score)
    .map((entry) => entry.item);

  const merged: AggregateItem[] = [];
  const rowByUrl = new Map<string, AggregateItem>();
  for (const item of ordered) {
    const mergeable = MERGEABLE_SOURCES.includes(item.source);
    const existing = mergeable ? rowByUrl.get(normalizeUrlKey(item.url)) : undefined;
    if (existing) {
      existing.sources = [...new Set([...existing.sources, ...item.sources])].sort(
        (a, b) => SOURCE_PRIORITY[b] - SOURCE_PRIORITY[a],
      );
      if (item.tab && !existing.tab) existing.tab = item.tab;
    } else {
      const row = { ...item, sources: [...item.sources] };
      if (mergeable) rowByUrl.set(normalizeUrlKey(item.url), row);
      merged.push(row);
    }
  }
  return merged;
}

export function useAggregateSearch(profile: string, query?: string): SearchResult<AggregateItem> {
  // Nothing is fetched until the user types a keyword. Tabs and bookmarks are
  // fetched unfiltered once and filtered in memory; history and collections use
  // their SQL query per keystroke.
  const hasQuery = !!query?.trim();
  const tabs = useTabSearch(undefined, hasQuery);
  const bookmarks = useBookmarkSearch(undefined, profile, hasQuery);
  const history = useHistorySearch(profile, query, hasQuery);
  const collections = useCollectionSearch(profile, query, hasQuery);
  const workspaces = useWorkspaceSearch(profile, hasQuery);

  const sources = [tabs, bookmarks, history, collections, workspaces];

  const data = useMemo(() => {
    if (!hasQuery) return [];
    const items: AggregateItem[] = [];
    for (const tab of tabs.data ?? []) {
      items.push({ key: `tab-${tab.key()}`, source: "tab", sources: ["tab"], title: tab.title, url: tab.url, tab });
    }
    for (const entry of bookmarks.data ?? []) {
      items.push({
        key: `bookmark-${entry.id}`,
        source: "bookmark",
        sources: ["bookmark"],
        title: entry.title,
        url: entry.url,
        date: parseDate(entry.lastVisited),
        entry,
      });
    }
    for (const entry of history.data ?? []) {
      items.push({
        key: `history-${entry.id}`,
        source: "history",
        sources: ["history"],
        title: entry.title,
        url: entry.url,
        date: parseDate(entry.lastVisited),
        entry,
      });
    }
    for (const entry of collections.data ?? []) {
      items.push({
        key: `collection-${entry.id}`,
        source: "collection",
        sources: ["collection"],
        title: entry.title,
        url: entry.url,
        date: parseDate(entry.lastVisited),
        entry,
      });
    }
    for (const workspace of workspaces.data ?? []) {
      items.push({
        key: `workspace-${workspace.id}`,
        source: "workspace",
        sources: ["workspace"],
        title: workspace.name,
        url: workspace.connectionUrl,
        date: parseEpochSeconds(workspace.last_active_time),
        workspace,
      });
    }
    return rankAggregateItems(items, query);
  }, [tabs.data, bookmarks.data, history.data, collections.data, workspaces.data, query, hasQuery]);

  // Only surface an error when every source failed (e.g. Edge not installed);
  // a single missing source degrades gracefully.
  const errorViews = sources.map((s) => s.errorView).filter(Boolean);
  const errorView = errorViews.length === sources.length ? errorViews[0] : undefined;

  return {
    data,
    isLoading: hasQuery && sources.some((s) => s.isLoading),
    errorView,
  };
}
