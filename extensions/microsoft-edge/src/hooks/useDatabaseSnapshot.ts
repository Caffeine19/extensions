import { copyFile, mkdir, writeFile } from "fs/promises";
import { createHash } from "crypto";
import { tmpdir } from "os";
import path from "path";
import { useEffect, useState } from "react";

interface DatabaseSnapshot {
  snapshotPath?: string;
  isLoading: boolean;
}

/**
 * Edge keeps its SQLite databases locked while it runs, so reads against the
 * live file can fail with "database is locked". Querying a snapshot copy
 * instead makes reads immune to Edge's writes (the same workaround
 * @raycast/utils applies internally when opening a busy database).
 */
export function useDatabaseSnapshot(dbPath?: string): DatabaseSnapshot {
  const [snapshotPath, setSnapshotPath] = useState<string>();
  const [isLoading, setIsLoading] = useState<boolean>(!!dbPath);

  useEffect(() => {
    if (!dbPath) {
      setSnapshotPath(undefined);
      setIsLoading(false);
      return;
    }
    let cancelled = false;
    setIsLoading(true);
    const dir = path.join(tmpdir(), "microsoft-edge-raycast", createHash("sha1").update(dbPath).digest("hex"));
    const target = path.join(dir, "db.sqlite");
    (async () => {
      await mkdir(dir, { recursive: true });
      await copyFile(dbPath, target);
      // drop any WAL frames so the copy is a consistent snapshot
      await writeFile(target + "-shm", "");
      await writeFile(target + "-wal", "");
      if (cancelled) return;
      setSnapshotPath(target);
      setIsLoading(false);
    })().catch(() => {
      // fall back to reading the live database if the copy fails
      if (cancelled) return;
      setSnapshotPath(dbPath);
      setIsLoading(false);
    });
    return () => {
      cancelled = true;
    };
  }, [dbPath]);

  return { snapshotPath, isLoading };
}
