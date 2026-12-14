import { Action, ActionPanel, Form, LaunchProps, open, showToast, Toast } from '@raycast/api';
import { useState } from 'react';
import { buildFunnelAuditUrl } from './lib/swipeharbor';

interface FunnelAuditArguments {
  url?: string;
}

export default function FunnelAuditCommand(props: LaunchProps<{ arguments: FunnelAuditArguments }>) {
  const [targetUrl, setTargetUrl] = useState(props.arguments?.url ?? '');

  async function handleSubmit(values: { url: string }) {
    try {
      const auditUrl = buildFunnelAuditUrl(values.url);
      await open(auditUrl);
    } catch (err) {
      await showToast({
        style: Toast.Style.Failure,
        title: 'Invalid Landing Page URL',
        message: err instanceof Error ? err.message : 'Enter a valid http(s) URL or domain.',
      });
    }
  }

  return (
    <Form
      actions={
        <ActionPanel>
          <Action.SubmitForm title="Run Free Funnel Audit" onSubmit={handleSubmit} />
          <Action.OpenInBrowser
            title="Open Funnel Audit Home"
            url={buildFunnelAuditUrl()}
          />
        </ActionPanel>
      }
    >
      <Form.TextField
        id="url"
        title="Landing Page URL"
        placeholder="https://competitor.com/offer"
        value={targetUrl}
        onChange={setTargetUrl}
      />
      <Form.Description
        title="Free 60s Audit"
        text="Opens SwipeHarbor's free landing page funnel performance audit (redirect chain, pixels, copy structure, and offer signals)."
      />
    </Form>
  );
}
