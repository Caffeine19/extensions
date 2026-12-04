import { PopToRootType, closeMainWindow, popToRoot } from "@raycast/api";
import { runAppleScript } from "@raycast/utils";

import { execSync } from "child_process";

import { DEFAULT_PROFILE_ID } from "../constants";

import { geNotInstalledMessage } from "../utils/messageUtils";
import { getAppExecutablePath, getApplicationName } from "../utils/appUtils";

import { NewWindowOptions, SettingsProfileOpenBehaviour, Tab } from "../types/interfaces";

export async function getOpenTabs(): Promise<Tab[]> {
  await validateAppIsInstalled();

  // Bulk-read each window's titles and URLs (2 Apple events per window instead of
  // 2 per tab), which is ~15x faster with many tabs open.
  const openTabs = await runAppleScript(`
      set _output to ""
      tell application "${getApplicationName()}"
        set _window_count to count of windows
        set _window_index to 1
        repeat with w in windows
          set _titles to (title of tabs of w) as list
          set _urls to (URL of tabs of w) as list
          repeat with _tab_index from 1 to count of _titles
            set _output to (_output & (item _tab_index of _titles) & "${Tab.TAB_CONTENTS_SEPARATOR}" & (item _tab_index of _urls) & "${
              Tab.TAB_CONTENTS_SEPARATOR
            }" & "" & "${Tab.TAB_CONTENTS_SEPARATOR}" & _window_index & "${
              Tab.TAB_CONTENTS_SEPARATOR
            }" & _tab_index & linefeed)
          end repeat
          set _window_index to _window_index + 1
          if _window_index > _window_count then exit repeat
        end repeat
      end tell
      return _output
  `);

  return openTabs
    .split("\n")
    .filter((line) => line.length !== 0)
    .map((line) => Tab.parse(line));
}

export async function openNewTab({
  url,
  query,
  profileCurrent,
  profileOriginal = DEFAULT_PROFILE_ID,
  openTabInProfile,
}: {
  url?: string;
  query?: string;
  profileCurrent: string;
  profileOriginal?: string;
  openTabInProfile: SettingsProfileOpenBehaviour;
}): Promise<boolean | string> {
  setTimeout(() => {
    popToRoot({ clearSearchBar: true });
  }, 3000);
  await Promise.all([
    closeMainWindow({ clearRootSearch: true, popToRootType: PopToRootType.Suspended }),
    validateAppIsInstalled(),
  ]);

  let script = "";

  const getOpenInProfileCommand = (profile: string) => `
    set profile to quoted form of "${profile}"
    set link to quoted form of "${url ? url : query ? "https://google.com/search?q=" + query : "about:blank"}"
    do shell script "open -na '${getApplicationName()}' --args --profile-directory=" & profile & " " & link
  `;

  switch (openTabInProfile) {
    case SettingsProfileOpenBehaviour.Default:
      script = getOpenInProfileCommand(DEFAULT_PROFILE_ID);
      break;
    case SettingsProfileOpenBehaviour.ProfileCurrent:
      script = getOpenInProfileCommand(profileCurrent);
      break;
    case SettingsProfileOpenBehaviour.ProfileOriginal:
      script = getOpenInProfileCommand(profileOriginal);
      break;
  }

  return await runAppleScript(script);
}

export async function setActiveTab(tab: Tab): Promise<void> {
  await runAppleScript(`
    tell application "${getApplicationName()}"
      activate

      -- this iteration finds the window that has the target tab and brings that to front
      set _targetURL to "${tab.url}"
      repeat with w in windows
        set _tab_index to 1
        repeat with t in tabs of w
          if URL of t is equal to _targetURL then
            set index of w to 1
            exit repeat
          end if
          set _tab_index to _tab_index + 1
        end repeat
        if URL of active tab of w is equal to _targetURL then
          exit repeat
        end if
      end repeat

      -- this iteration activates the target Tab in the active window
      repeat with w in windows
        set _tab_index to 1
        repeat with t in tabs of w
          if URL of t is equal to _targetURL then
            set active tab index of w to _tab_index
            exit repeat
          end if
          set _tab_index to _tab_index + 1
        end repeat
        if URL of active tab of w is equal to _targetURL then
          exit repeat
        end if
      end repeat
    end tell
  `);
}

export const validateAppIsInstalled = async () => {
  const appInstalled = await runAppleScript(`
    set isInstalled to false
    try
        do shell script "osascript -e 'exists application \\"${getApplicationName()}\\"'"
        set isInstalled to true
    end try

    return isInstalled`);

  if (appInstalled === "false") {
    throw new Error(geNotInstalledMessage());
  }
};

export async function getActiveTabUrl(): Promise<string> {
  await validateAppIsInstalled();

  const activeTabUrl = await runAppleScript(
    `tell application "${getApplicationName()}" to return URL of active tab of front window`,
  );

  return activeTabUrl;
}

export async function openNewWindow(options: NewWindowOptions = {}) {
  console.log("🚀 ~ index.ts:155 ~ openNewWindow ~ options:", options);
  // await validateAppIsInstalled();

  const appExecutablePath = getAppExecutablePath();
  const switches = [];
  if (options.incognito) {
    switches.push("--incognito");
  }
  if (options.profileDirectory && options.profileDirectory != DEFAULT_PROFILE_ID) {
    switches.push(`--profile-directory="${options.profileDirectory}"`);
  }
  switches.push("--new-window");
  const command = `"${appExecutablePath}" ${switches.join(" ")}`;
  console.log("🚀 ~ index.ts:166 ~ openNewWindow ~ command:", command);

  return execSync(command);
}
