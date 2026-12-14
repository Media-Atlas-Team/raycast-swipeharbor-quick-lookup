import { Action, ActionPanel, Icon, LaunchProps, List } from '@raycast/api';
import { useState } from 'react';
import { buildVslSearchUrl } from './lib/swipeharbor';

interface VslSearchArguments {
  query?: string;
}

const PRESET_VSL_QUERIES = [
  { title: 'All Recent Rumble VSLs', query: '', subtitle: 'Browse latest captured Rumble VSL transcripts' },
  { title: 'Health & Joint Pain Hooks', query: 'joint pain', subtitle: 'Spoken VSL opening hooks & CTAs' },
  { title: 'Weight Loss & Metabolism', query: 'metabolism', subtitle: 'Spoken VSL opening hooks & CTAs' },
  { title: 'Finance & Retirement Angles', query: 'retirement', subtitle: 'Spoken VSL opening hooks & CTAs' },
  { title: 'Testosterone & Men Health', query: 'testosterone', subtitle: 'Spoken VSL opening hooks & CTAs' },
];

export default function VslSearchCommand(props: LaunchProps<{ arguments: VslSearchArguments }>) {
  const [query, setQuery] = useState(props.arguments?.query ?? '');

  return (
    <List
      searchText={query}
      onSearchTextChange={setQuery}
      searchBarPlaceholder="Search spoken Rumble VSL transcripts or hooks..."
    >
      {query.trim() ? (
        <List.Section title="Search Rumble VSL Transcripts">
          <List.Item
            icon={Icon.Video}
            title={`Search Rumble VSLs for "${query.trim()}"`}
            subtitle={buildVslSearchUrl(query)}
            actions={
              <ActionPanel>
                <Action.OpenInBrowser title="Open Rumble VSL Search" url={buildVslSearchUrl(query)} />
                <Action.CopyToClipboard title="Copy Search URL" content={buildVslSearchUrl(query)} />
              </ActionPanel>
            }
          />
        </List.Section>
      ) : null}

      <List.Section title="Quick VSL Research Presets">
        {PRESET_VSL_QUERIES.map((preset) => (
          <List.Item
            key={preset.title}
            icon={Icon.SpeechBubble}
            title={preset.title}
            subtitle={preset.subtitle}
            actions={
              <ActionPanel>
                <Action.OpenInBrowser
                  title="Open in SwipeHarbor VSL Library"
                  url={buildVslSearchUrl(preset.query)}
                />
              </ActionPanel>
            }
          />
        ))}
      </List.Section>
    </List>
  );
}
