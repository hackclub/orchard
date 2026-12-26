<script lang="ts">
  import { KeyRound } from 'lucide-svelte';
  import { Alert } from '@orchardlabs/ui';
  import { ComponentDoc } from '$lib';

  const usage = `<script>
  import { Alert } from '@orchardlabs/ui';
${'</'}script>

<Alert tone="warning" title="Certificate expires in 3 days">
  Renew it to keep shop.example.com on HTTPS.
  {#snippet actions()}
    <a href="/domains" class="rounded-control border border-edge bg-surface px-3 py-1 text-callout hover:bg-hover">
      Renew
    </a>
  {/snippet}
</Alert>`;

  const props = [
    {
      name: 'tone',
      type: "'info' | 'success' | 'warning' | 'error'",
      default: "'info'",
      description: 'Colour and icon. Error is announced right away.'
    },
    { name: 'title', type: 'string', description: 'What happened.' },
    { name: 'children', type: 'Snippet', description: 'What to do about it, in one line.' },
    { name: 'icon', type: 'Snippet', description: 'Replaces the icon of the tone.' },
    { name: 'actions', type: 'Snippet', description: 'The control that fixes it.' },
    {
      name: 'dismissible',
      type: 'boolean',
      default: 'false',
      description: 'Adds a Dismiss button. A new title or tone shows the alert again.'
    },
    { name: 'ondismiss', type: '() => void', description: 'Runs after Dismiss.' }
  ];

  const longMessage =
    'It returned 503 after 4 attempts to pull registry.internal.example.com/storefront/checkout-service@sha256:9f86d081884c7d659a2feaa0c55ad015a3bf4f1b2b0b822cd15d6c15b0f00a08 for the production release in eu-west-1. The release from Tuesday keeps serving traffic, and the next attempt starts when the registry answers its health check.';

  let expanded = $state(false);
  let round = $state(0);
  let dismissed = $state(false);

  function restore() {
    round += 1;
    dismissed = false;
  }
</script>

<ComponentDoc
  title="Alert"
  description="A message about this page, with the action that fixes it."
  {usage}
  {props}
>
  <div class="grid gap-3">
    <Alert tone="info" title="Backups run at 02:00 UTC">The next one starts in 4 hours.</Alert>
    <Alert tone="success" title="Domain verified">shop.example.com now serves this app.</Alert>
    <Alert tone="warning" title="Certificate expires in 3 days">
      Renew it to keep shop.example.com on HTTPS.
      {#snippet actions()}
        <a
          href="/components/content/badge"
          class="rounded-control border border-edge bg-surface px-3 py-1 text-callout hover:bg-hover"
        >
          Renew
        </a>
      {/snippet}
    </Alert>
    <Alert tone="error" title="Build failed">The Dockerfile has no CMD or ENTRYPOINT.</Alert>
    <Alert tone="info">A message without a title.</Alert>
    <Alert tone="info" title="API key created">
      {#snippet icon()}<KeyRound size={16} />{/snippet}
      ci-deploy can now publish to production.
    </Alert>
    <Alert tone="error" title="Couldn't reach registry.internal.example.com">
      <span
        id="long-message"
        class="-my-1 py-1 [text-box:trim-both_cap_alphabetic] {expanded ? 'block' : 'line-clamp-2'}"
        data-allow-clip>{longMessage}</span
      >
      {#snippet actions()}
        <button
          type="button"
          class="rounded-control border border-edge bg-surface px-3 py-1 text-callout hover:bg-hover"
          aria-expanded={expanded}
          aria-controls="long-message"
          onclick={() => (expanded = !expanded)}
        >
          {expanded ? 'Show less' : 'Show all'}
        </button>
      {/snippet}
    </Alert>
    {#key round}
      <Alert
        tone="success"
        title="Import finished"
        dismissible
        ondismiss={() => (dismissed = true)}
      >
        1,284 rows added.
      </Alert>
    {/key}
    {#if dismissed}
      <button
        type="button"
        class="h-9 justify-self-start rounded-control border border-edge bg-surface px-3 text-callout hover:bg-hover"
        onclick={restore}
      >
        Show the alert again
      </button>
    {/if}
  </div>
</ComponentDoc>
