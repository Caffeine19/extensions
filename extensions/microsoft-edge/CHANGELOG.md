# Microsoft Edge Changelog

## [Aggregated Search] - {PR_MERGE_DATE}

- New **Search Everything** command: search open tabs, bookmarks, history, collections and workspaces in one ranked list, with a Search Web action
- Speed up tab listing by bulk-reading tab titles and URLs per window (~15x faster than the previous per-tab loop)
- Parse the bookmarks file once per profile instead of on every keystroke
- Fix: collections search crashed with a JSON parse error because Edge stores item sources as blobs, which the SQLite reader returns as byte arrays
- Fix: history and collections searches could silently return nothing because Edge keeps their databases locked while it runs; queries now run against a snapshot copy instead of the live database
- Search Everything no longer runs an empty search on open; it searches once a keyword is typed and shows a loading state while results are being fetched
- Search Everything merges tab, bookmark and history entries sharing a URL into one row carrying every matching source tag
- Search Everything recognizes URL-like input (like browser command bars do) and pins a "— Visit" row at the top, so a pasted URL opens with Enter

## [Show Local Profiles] - 2026-12-07

- Fix: profiles without a signed-in account were left out of the profile dropdown; they now show with their profile name ([#25359](https://github.com/raycast/extensions/issues/25359))

## [Fix Search With Special Characters] - 2026-11-10

- Fix: searching history or collections for text with an apostrophe failed with an SQL error
- Fix: `%` and `_` in a search now match literally instead of acting as wildcards

## [Search Workspace] - 2026-03-05

- New **Search Workspace** command to browse and launch Edge Workspaces

## [Fix New Tab + Modernize] - 2025-08-04

- Fix: **New Tab** command would crash (ref: [Issue #16017](https://github.com/raycast/extensions/issues/16017))
- Modernize to use latest Raycast configuration
- Specify extension is "MacOS" only due to use of `AppleScript`

## [Enhancements] - 2024-12-03

- Replace `run-applescript` with Raycast's own
- Hide "Install with Homebrew" `Action` during installation otherwise it is possible to run the Action multiple times
- New "Copy Active Tab URL" command allows you to easily copy the active URL to Clipboard

## [Multiple fixes and new features] - 2023-07-14

- Added Stable, Dev, Beta and Canary build support
- Fix all bugs reported
- Remove unsafe JS command execution
- Correct error notification
- Removed useDev support previously added

## [Enhancement] - 2023-03-22

- add useDev support Microsoft Edge Dev

## [Profiles support] - 2023-01-25

- Added support for profiles across all commands
- Added support for opening tabs in different profiles

## [Initial Version] - 2021-11-22

- Add Microsoft Edge extension
