import { ReactElement, ReactNode } from "react";
import { Action, ActionPanel, closeMainWindow, getPreferenceValues, showToast, Toast } from "@raycast/api";
import { openNewTab, setActiveTab } from "../actions";
import { Preferences, SettingsProfileOpenBehaviour, Tab, Workspace } from "../types/interfaces";
import { useCachedState } from "@raycast/utils";
import { DEFAULT_PROFILE_ID } from "../constants";
import { getAppExecutablePath, getCurrentProfileCacheKey } from "../utils/appUtils";
import { execSync } from "child_process";

export class EdgeActions {
  public static NewTab = NewTabActions;
  public static TabList = TabListItemActions;
  public static TabHistory = HistoryItemActions;
  public static Workspace = WorkspaceItemActions;
  public static SearchWeb = SearchWebAction;
  public static OpenUrl = OpenUrlAction;
}

// Pass as `children` to the action panels below, which render extra actions in
// second position so Raycast assigns ⌘⏎ to it.
function SearchWebAction({ query }: { query: string }): ReactElement {
  const { openTabInProfile } = getPreferenceValues<Preferences>();
  const [profileCurrent] = useCachedState(getCurrentProfileCacheKey(), DEFAULT_PROFILE_ID);

  return (
    <Action
      title={`Search Web for "${query}"`}
      onAction={() => openNewTab({ query, profileCurrent, openTabInProfile })}
    />
  );
}

function OpenUrlAction({ url, title = "Visit" }: { url: string; title?: string }): ReactElement {
  const { openTabInProfile } = getPreferenceValues<Preferences>();
  const [profileCurrent] = useCachedState(getCurrentProfileCacheKey(), DEFAULT_PROFILE_ID);

  return <Action title={title} onAction={() => openNewTab({ url, profileCurrent, openTabInProfile })} />;
}

function NewTabActions({ query }: { query?: string }): ReactElement {
  const { openTabInProfile } = getPreferenceValues<Preferences>();
  const [profileCurrent] = useCachedState(getCurrentProfileCacheKey(), DEFAULT_PROFILE_ID);

  return (
    <ActionPanel title="New Tab">
      <Action
        onAction={() => openNewTab({ query, profileCurrent, openTabInProfile })}
        title={query ? `Search "${query}"` : "Open Empty Tab"}
      />
    </ActionPanel>
  );
}

function TabListItemActions({ tab, children }: { tab: Tab; children?: ReactNode }) {
  return (
    <ActionPanel title={tab.title}>
      <GoToTab tab={tab} />
      {children}
      <Action.CopyToClipboard title="Copy URL" content={tab.url} />
    </ActionPanel>
  );
}

function HistoryItemActions({
  title,
  url,
  profile: profileOriginal,
  children,
}: {
  title: string;
  url: string;
  profile: string;
  children?: ReactNode;
}): ReactElement {
  const { openTabInProfile } = getPreferenceValues<Preferences>();
  const [profileCurrent] = useCachedState(getCurrentProfileCacheKey(), DEFAULT_PROFILE_ID);

  return (
    <ActionPanel title={title}>
      <Action onAction={() => openNewTab({ url, profileOriginal, profileCurrent, openTabInProfile })} title={"Open"} />
      {children}
      <ActionPanel.Section title={"Open in profile"}>
        <Action
          onAction={() =>
            openNewTab({
              url,
              profileOriginal,
              profileCurrent,
              openTabInProfile: SettingsProfileOpenBehaviour.ProfileCurrent,
            })
          }
          title={"Open in Current Profile"}
        />
        <Action
          onAction={() =>
            openNewTab({
              url,
              profileOriginal,
              profileCurrent,
              openTabInProfile: SettingsProfileOpenBehaviour.ProfileOriginal,
            })
          }
          title={"Open in Original Profile"}
        />
      </ActionPanel.Section>
      <Action.CopyToClipboard title="Copy URL" content={url} shortcut={{ modifiers: ["cmd"], key: "c" }} />
    </ActionPanel>
  );
}

function WorkspaceItemActions({
  workspace,
  profile,
  children,
}: {
  workspace: Workspace;
  profile: string;
  children?: ReactNode;
}) {
  const launchWorkspace = async (profile: string, workspace: Workspace) => {
    const command = `"${getAppExecutablePath()}" --profile-directory="${profile}" --launch-workspace="${workspace.id}"`;

    const toast = await showToast({
      style: Toast.Style.Animated,
      title: "Launching workspace...",
    });

    try {
      execSync(command);
      toast.style = Toast.Style.Success;
      toast.title = "Workspace launched";
      await closeMainWindow();
    } catch (err) {
      toast.style = Toast.Style.Failure;
      toast.title = "Failed to launch workspace";
      toast.message =
        err instanceof Error ? err.message : "An unknown error occurred while trying to launch the workspace";
    }
  };

  return (
    <ActionPanel>
      <Action title="Open" onAction={() => launchWorkspace(profile, workspace)} />
      {children}
      <Action.CopyToClipboard
        content={workspace.connectionUrl}
        title="Copy Share Link"
        shortcut={{ modifiers: ["cmd"], key: "c" }}
      />
    </ActionPanel>
  );
}

function GoToTab(props: { tab: Tab }) {
  async function handleAction() {
    await setActiveTab(props.tab);
    await closeMainWindow();
  }

  return <Action title="Open Tab" onAction={handleAction} />;
}
