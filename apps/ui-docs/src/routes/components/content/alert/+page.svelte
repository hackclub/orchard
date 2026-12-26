<script lang="ts">
  import { KeyRound } from 'lucide-svelte';
  import { Alert, Button } from '@orchardlabs/ui';
  import { ComponentDoc, State, StateGrid } from '$lib';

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
  {props}
  guide={['Say what happened, then offer the fix.', 'Leave people without a next step.']}
>
  <StateGrid columns={2}
    ><State label="Info"
      ><div class="grid w-full gap-3">
        <Alert tone="info" title="Backups run at 02:00 UTC">The next one starts in 4 hours.</Alert>
      </div></State
    ><State label="Success"
      ><div class="grid w-full gap-3">
        <Alert tone="success" title="Domain verified">shop.example.com now serves this app.</Alert>
      </div></State
    ><State label="Warning, with an action"
      ><div class="grid w-full gap-3">
        <Alert tone="warning" title="Certificate expires in 3 days">
          Renew it to keep shop.example.com on HTTPS.
          {#snippet actions()}
            <Button size="sm" href="/components/content/badge">Renew</Button>
          {/snippet}
        </Alert>
      </div></State
    ><State label="Error"
      ><div class="grid w-full gap-3">
        <Alert tone="error" title="Build failed">The Dockerfile has no CMD or ENTRYPOINT.</Alert>
      </div></State
    ><State label="No title"
      ><div class="grid w-full gap-3">
        <Alert tone="info">A message without a title.</Alert>
      </div></State
    ><State label="Own icon"
      ><div class="grid w-full gap-3">
        <Alert tone="info" title="API key created">
          {#snippet icon()}<KeyRound size={16} />{/snippet}
          ci-deploy can now publish to production.
        </Alert>
      </div></State
    ><State label="Long message"
      ><div class="grid w-full gap-3">
        <Alert tone="error" title="Couldn't reach registry.internal.example.com">
          <span
            id="long-message"
            class="-my-1 py-1 [text-box:trim-both_cap_alphabetic] {expanded
              ? 'block'
              : 'line-clamp-2'}"
            data-allow-clip>{longMessage}</span
          >
          {#snippet actions()}
            <Button
              size="sm"
              aria-expanded={expanded}
              aria-controls="long-message"
              onclick={() => (expanded = !expanded)}
            >
              {expanded ? 'Show less' : 'Show all'}
            </Button>
          {/snippet}
        </Alert>
      </div></State
    ><State label="Can be dismissed"
      ><div class="grid w-full gap-3">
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
          <span class="justify-self-start"
            ><Button onclick={restore}>Show the alert again</Button></span
          >
        {/if}
      </div></State
    ></StateGrid
  >

  {#snippet good()}
    <Alert tone="error" title="Build failed">
      The Dockerfile has no start command.
      {#snippet actions()}<Button size="sm">Open logs</Button>{/snippet}
    </Alert>
  {/snippet}
  {#snippet bad()}
    <Alert tone="error" title="Error">Something went wrong. Try again later.</Alert>
  {/snippet}
</ComponentDoc>
