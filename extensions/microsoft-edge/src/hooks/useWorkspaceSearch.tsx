import { existsSync, promises } from "fs";
import { validateAppIsInstalled } from "../actions";
import { SearchResult, Workspace, WorkspaceCache } from "../types/interfaces";
import { geNotInstalledMessage, getNoWorkspacesMessage } from "../utils/messageUtils";
import { getWorkspacesCachePath } from "../utils/pathUtils";
import { useCallback, useEffect, useState } from "react";
import { NotInstalledError, NoWorkspacesError, UnknownError } from "../components";

const getWorkspaces = async (profile?: string): Promise<Workspace[]> => {
  // First check if the app is installed
  await validateAppIsInstalled();

  const workspaceCacheFilePath = getWorkspacesCachePath(profile);
  console.log("🚀 ~ useWorkspaceSearch.tsx:14 ~ getWorkspaces ~ workspaceCacheFilePath:", workspaceCacheFilePath);
  if (!existsSync(workspaceCacheFilePath)) {
    throw new Error(getNoWorkspacesMessage());
  }

  const fileBuffer = await promises.readFile(workspaceCacheFilePath, { encoding: "utf-8" });

  const cache = JSON.parse(fileBuffer) as WorkspaceCache;
  console.log("🚀 ~ useWorkspaceSearch.tsx:21 ~ getWorkspaces ~ cache:", cache);

  return cache.workspaces;
};

export function useWorkspaceSearch(profileOverride?: string, enabled = true): SearchResult<Workspace> {
  const [data, setData] = useState<Workspace[]>([]);
  const [isLoading, setIsLoading] = useState<boolean>(true);
  const [profileState, setProfileState] = useState<string>();
  const [errorView, setErrorView] = useState<React.ReactNode>();

  const profile = profileOverride ?? profileState;

  const revalidate = useCallback((profileId: string) => {
    setProfileState(profileId);
  }, []);

  useEffect(() => {
    if (!enabled) {
      setIsLoading(false);
      return;
    }
    setIsLoading(true);
    let cancelled = false;
    getWorkspaces(profile)
      .then((workspaces) => {
        if (cancelled) return;
        setData(workspaces);
        setIsLoading(false);
      })
      .catch((e) => {
        if (cancelled) return;
        if (e.message === geNotInstalledMessage()) {
          setErrorView(<NotInstalledError />);
        } else if (e.message === getNoWorkspacesMessage()) {
          setErrorView(<NoWorkspacesError />);
        } else {
          setErrorView(<UnknownError />);
        }
        setIsLoading(false);
      });
    return () => {
      cancelled = true;
    };
  }, [profile, enabled]);

  return {
    data,
    isLoading,
    errorView,
    revalidate,
  };
}
