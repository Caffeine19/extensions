import * as fs from "fs";
import { useSQL } from "@raycast/utils";
import { HistoryEntry, SearchResult } from "../types/interfaces";
import { getHistoryDbPath } from "../utils/pathUtils";
import { titleLikeClauses } from "../utils/sqlUtils";
import { useIsAppInstalled } from "./useIsAppInstalled";
import { useDatabaseSnapshot } from "./useDatabaseSnapshot";
import { NoHistoryError } from "../components/error/NoHistoryError";

const getHistoryQuery = (table: string, date_field: string, terms: string[]) =>
  `SELECT id,
            url,
            title,
            datetime(${date_field} /
                     1000000 +
                     (strftime('%s', '1601-01-01')),
                     'unixepoch',
                     'localtime') as lastVisited
     FROM ${table}
     WHERE ${titleLikeClauses(table, terms)}
     ORDER BY ${date_field} DESC LIMIT 30;`;

export function useHistorySearch(profile: string, query?: string, enabled = true): SearchResult<HistoryEntry> {
  const terms = query ? query.trim().split(" ") : [""];
  const queries = getHistoryQuery("urls", "last_visit_time", terms);
  const dbPath = getHistoryDbPath(profile);
  const { errorView } = useIsAppInstalled();

  if (errorView) {
    return { isLoading: false, data: [], errorView };
  }

  if (!fs.existsSync(dbPath)) {
    return { isLoading: false, data: [], errorView: <NoHistoryError /> };
  }

  // Query a snapshot copy so Edge's write locks can't break reads
  const { snapshotPath, isLoading: snapshotLoading } = useDatabaseSnapshot(enabled ? dbPath : undefined);

  const { data, isLoading, permissionView, revalidate } = useSQL<HistoryEntry>(snapshotPath ?? dbPath, queries, {
    execute: enabled && !!snapshotPath,
  });

  return {
    data,
    isLoading: isLoading || snapshotLoading,
    errorView: permissionView,
    revalidate,
  };
}
