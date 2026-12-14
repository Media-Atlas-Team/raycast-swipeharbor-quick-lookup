import { Action, ActionPanel, Icon, LaunchProps, List, showToast, Toast } from '@raycast/api';
import { useEffect, useState } from 'react';
import {
  buildBrandLookupUrl,
  buildFunnelAuditUrl,
  DomainPulseSummary,
  fetchDomainPulse,
  normalizeDomain,
  SWIPEHARBOR_ORIGIN,
} from './lib/swipeharbor';

interface DomainPulseArguments {
  domain?: string;
}

export default function DomainPulseCommand(props: LaunchProps<{ arguments: DomainPulseArguments }>) {
  const [searchText, setSearchText] = useState(props.arguments?.domain ?? '');
  const [summary, setSummary] = useState<DomainPulseSummary | null>(null);
  const [errorMessage, setErrorMessage] = useState<string | null>(null);
  const [isLoading, setIsLoading] = useState(false);

  async function runPulse(raw: string) {
    const trimmed = raw.trim();
    if (!trimmed) {
      setSummary(null);
      setErrorMessage(null);
      return;
    }
    setIsLoading(true);
    setErrorMessage(null);
    try {
      const data = await fetchDomainPulse(trimmed);
      setSummary(data);
    } catch (err) {
      const message = err instanceof Error ? err.message : 'Domain Pulse request failed.';
      setSummary(null);
      setErrorMessage(message);
      await showToast({
        style: Toast.Style.Failure,
        title: 'SwipeHarbor Domain Pulse Unavailable',
        message,
      });
    } finally {
      setIsLoading(false);
    }
  }

  useEffect(() => {
    if (props.arguments?.domain?.trim()) {
      void runPulse(props.arguments.domain);
    }
  }, []);

  let safeDomain: string | null = null;
  try {
    if (searchText.trim()) {
      safeDomain = normalizeDomain(searchText);
    }
  } catch {
    safeDomain = null;
  }

  return (
    <List
      isLoading={isLoading}
      searchText={searchText}
      onSearchTextChange={setSearchText}
      searchBarPlaceholder="Enter competitor domain (e.g., ag1.com) and press Enter..."
      throttle
    >
      {safeDomain ? (
        <List.Section title={`Actions for ${safeDomain}`}>
          <List.Item
            icon={Icon.MagnifyingGlass}
            title={`Run Live 9-Network Domain Pulse for ${safeDomain}`}
            subtitle="GET /api/public/domain-pulse"
            actions={
              <ActionPanel>
                <Action title="Fetch Live Domain Pulse" icon={Icon.Globe} onAction={() => void runPulse(safeDomain!)} />
                <Action.OpenInBrowser
                  title="Open Brand Ad Lookup"
                  url={buildBrandLookupUrl(safeDomain)}
                />
                <Action.OpenInBrowser
                  title="Run Free Funnel Audit"
                  url={buildFunnelAuditUrl(safeDomain)}
                />
              </ActionPanel>
            }
          />
          <List.Item
            icon={Icon.Globe}
            title={`Open Brand Ad Lookup — ${safeDomain}`}
            subtitle="swipeharbor.com/brand-ad-lookup"
            actions={
              <ActionPanel>
                <Action.OpenInBrowser title="Open Brand Ad Lookup" url={buildBrandLookupUrl(safeDomain)} />
                <Action.OpenInBrowser title="Run Free Funnel Audit" url={buildFunnelAuditUrl(safeDomain)} />
              </ActionPanel>
            }
          />
          <List.Item
            icon={Icon.Gauge}
            title={`Run Free Funnel Audit — https://${safeDomain}`}
            subtitle="swipeharbor.com/tools/funnel-audit"
            actions={
              <ActionPanel>
                <Action.OpenInBrowser title="Open Free Funnel Audit" url={buildFunnelAuditUrl(safeDomain)} />
              </ActionPanel>
            }
          />
        </List.Section>
      ) : null}

      {errorMessage ? (
        <List.Section title="Domain Pulse Status (Fail-Closed)">
          <List.Item
            icon={Icon.ExclamationMark}
            title="Live Domain Pulse Unavailable"
            subtitle={errorMessage}
            actions={
              <ActionPanel>
                <Action.OpenInBrowser
                  title="Open SwipeHarbor Brand Ad Lookup"
                  url={safeDomain ? buildBrandLookupUrl(safeDomain) : `${SWIPEHARBOR_ORIGIN}/brand-ad-lookup`}
                />
                <Action.OpenInBrowser title="Open Hosted MCP Docs" url={`${SWIPEHARBOR_ORIGIN}/mcp`} />
              </ActionPanel>
            }
          />
        </List.Section>
      ) : null}

      {summary ? (
        <List.Section title={`Observed Pulse — ${summary.domain}`}>
          <List.Item
            icon={Icon.BarChart}
            title={`Active Ads: ${summary.activeAds ?? 'N/A'} | Total Observed: ${summary.totalAds ?? 'N/A'}`}
            subtitle={summary.networks.map((n) => `${n.network}: ${n.count}`).join(' • ') || 'Verified summary'}
            actions={
              <ActionPanel>
                <Action.OpenInBrowser title="Open Brand Ad Lookup" url={buildBrandLookupUrl(summary.domain)} />
                <Action.OpenInBrowser title="Run Free Funnel Audit" url={buildFunnelAuditUrl(summary.domain)} />
              </ActionPanel>
            }
          />
          {summary.topAds.map((ad) => (
            <List.Item
              key={ad.id}
              icon={Icon.Document}
              title={ad.headline}
              subtitle={ad.platform}
              actions={
                <ActionPanel>
                  <Action.OpenInBrowser title="Open Ad Forever-Link" url={ad.foreverLink} />
                  <Action.CopyToClipboard title="Copy Forever-Link" content={ad.foreverLink} />
                </ActionPanel>
              }
            />
          ))}
        </List.Section>
      ) : null}

      <List.Section title="SwipeHarbor Quick Links">
        <List.Item
          icon={Icon.Link}
          title="SwipeHarbor Brand Ad Lookup"
          subtitle="https://swipeharbor.com/brand-ad-lookup"
          actions={
            <ActionPanel>
              <Action.OpenInBrowser title="Open Brand Ad Lookup" url={`${SWIPEHARBOR_ORIGIN}/brand-ad-lookup`} />
            </ActionPanel>
          }
        />
        <List.Item
          icon={Icon.Terminal}
          title="SwipeHarbor Hosted MCP & REST API Docs"
          subtitle="https://swipeharbor.com/mcp"
          actions={
            <ActionPanel>
              <Action.OpenInBrowser title="Open MCP Docs" url={`${SWIPEHARBOR_ORIGIN}/mcp`} />
            </ActionPanel>
          }
        />
      </List.Section>
    </List>
  );
}
