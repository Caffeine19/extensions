import * as fs from "fs";
import { useSQL } from "@raycast/utils";
import { HistoryEntry, SearchResult } from "../types/interfaces";
import { getCollectionsDbPath } from "../utils/pathUtils";
import { titleLikeClauses } from "../utils/sqlUtils";
import { NoCollectionsError } from "../components/error/NoCollectionsError";
import { useIsAppInstalled } from "./useIsAppInstalled";
import { useDatabaseSnapshot } from "./useDatabaseSnapshot";

const getCollectionQuery = (table: string, date_field: string, terms: string[]) =>
  `SELECT id,
            source as url,
            title,
            ${date_field} as lastVisited
     FROM ${table}
     WHERE ${titleLikeClauses(table, terms)}
     ORDER BY ${date_field} DESC LIMIT 30;`;

// Edge stores a collection item's source as a BLOB, so node:sqlite hands it
// back as a Uint8Array (which JSON.parse would coerce into garbage).
function extractCollectionUrl(source: unknown): string {
  const text =
    typeof source === "string"
      ? source
      : source instanceof Uint8Array
        ? new TextDecoder().decode(source)
        : String(source ?? "");
  try {
    const parsed = JSON.parse(text);
    return typeof parsed?.url === "string" ? parsed.url : "";
  } catch {
    return text;
  }
}

export function useCollectionSearch(profile: string, query?: string, enabled = true): SearchResult<HistoryEntry> {
  const terms = query ? query.trim().split(" ") : [""];
  const queries = getCollectionQuery("items", "date_modified", terms);
  const dbPath = getCollectionsDbPath(profile);
  const { errorView } = useIsAppInstalled();

  if (errorView) {
    return { isLoading: false, data: [], errorView };
  }

  if (!fs.existsSync(dbPath)) {
    return { isLoading: false, data: [], errorView: <NoCollectionsError /> };
  }

  // Query a snapshot copy so Edge's write locks can't break reads
  const { snapshotPath, isLoading: snapshotLoading } = useDatabaseSnapshot(enabled ? dbPath : undefined);

  const { data, isLoading, permissionView, revalidate } = useSQL<HistoryEntry>(snapshotPath ?? dbPath, queries, {
    execute: enabled && !!snapshotPath,
  });

  return {
    data: data?.map((d) => ({ ...d, url: extractCollectionUrl(d.url) })),
    isLoading: isLoading || snapshotLoading,
    errorView: permissionView,
    revalidate,
  };
}
