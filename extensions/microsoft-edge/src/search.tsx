import { ActionPanel, Color, Icon, List } from "@raycast/api";
import { ReactElement, useState } from "react";
import { getFavicon, useCachedState } from "@raycast/utils";
import { AggregateItem, AggregateSource, useAggregateSearch } from "./hooks/useAggregateSearch";
import { EdgeActions } from "./components";
import EdgeProfileDropDown from "./components/EdgeProfileDropdown";
import { DEFAULT_PROFILE_ID } from "./constants";
import { getCurrentProfileCacheKey } from "./utils/appUtils";
import { getVisitUrl } from "./utils/urlUtils";

const SOURCE_TAGS: Record<AggregateSource, { value: string; color: Color }> = {
  tab: { value: "Tab", color: Color.Green },
  bookmark: { value: "Bookmark", color: Color.Blue },
  history: { value: "History", color: Color.Orange },
  collection: { value: "Collection", color: Color.Purple },
  workspace: { value: "Workspace", color: Color.Magenta },
};

function AggregateListItem({ item, profile, query }: { item: AggregateItem; profile: string; query: string }) {
  let actions;
  if (item.tab) {
    actions = (
      <EdgeActions.TabList tab={item.tab}>
        <EdgeActions.SearchWeb query={query} />
      </EdgeActions.TabList>
    );
  } else if (item.workspace) {
    actions = (
      <EdgeActions.Workspace workspace={item.workspace} profile={profile}>
        <EdgeActions.SearchWeb query={query} />
      </EdgeActions.Workspace>
    );
  } else {
    actions = (
      <EdgeActions.TabHistory title={item.title} url={item.url} profile={profile}>
        <EdgeActions.SearchWeb query={query} />
      </EdgeActions.TabHistory>
    );
  }

  return (
    <List.Item
      id={item.key}
      title={item.title}
      subtitle={item.url}
      icon={getFavicon(item.url)}
      accessories={item.sources.map((source) => ({ tag: SOURCE_TAGS[source] }))}
      actions={actions}
    />
  );
}

export default function Command(): ReactElement {
  const [searchText, setSearchText] = useState<string>();
  const [profile] = useCachedState<string>(getCurrentProfileCacheKey(), DEFAULT_PROFILE_ID);
  const { data, isLoading, errorView } = useAggregateSearch(profile, searchText);

  if (errorView) {
    return errorView as ReactElement;
  }

  const hasQuery = !!searchText?.trim();
  const visit = hasQuery ? getVisitUrl(searchText ?? "") : undefined;

  return (
    <List
      onSearchTextChange={setSearchText}
      isLoading={isLoading}
      throttle={true}
      searchBarPlaceholder="Search tabs, bookmarks, history, collections and workspaces"
      searchBarAccessory={<EdgeProfileDropDown />}
    >
      {!hasQuery ? (
        <List.EmptyView
          title="Search Microsoft Edge"
          description="Type to search your open tabs, bookmarks, history, collections and workspaces."
          icon={Icon.MagnifyingGlass}
        />
      ) : isLoading && !data?.length && !visit ? (
        <List.Item id="searching" title="Searching…" icon={Icon.MagnifyingGlass} />
      ) : !data?.length && !visit ? (
        <List.EmptyView
          title={`No results for "${searchText}"`}
          icon={Icon.MagnifyingGlass}
          actions={
            <ActionPanel>
              <EdgeActions.SearchWeb query={searchText ?? ""} />
            </ActionPanel>
          }
        />
      ) : null}
      {visit ? (
        <List.Section>
          <List.Item
            id="visit-url"
            title={visit.display}
            subtitle="go visit"
            icon={Icon.Globe}
            actions={
              <ActionPanel>
                <EdgeActions.OpenUrl url={visit.href} />
                <EdgeActions.SearchWeb query={searchText ?? ""} />
              </ActionPanel>
            }
          />
        </List.Section>
      ) : null}
      {data?.length ? (
        <List.Section title="Results">
          {data.map((item) => (
            <AggregateListItem key={item.key} item={item} profile={profile} query={searchText ?? ""} />
          ))}
        </List.Section>
      ) : null}
    </List>
  );
}
