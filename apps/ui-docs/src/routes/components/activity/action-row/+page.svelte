<script lang="ts">
  import { ActionRow, Button, Card, IconButton, Switch } from '@orchardlabs/ui';
  import { ComponentDoc, State, StateGrid } from '$lib';
  import { Copy, RefreshCw } from 'lucide-svelte';

  let paused = $state(false);

  const props = [
    { name: 'label', type: 'string', description: 'What the action is about.' },
    { name: 'hint', type: 'string', description: 'A fact needed to decide.' },
    { name: 'children', type: 'Snippet', description: 'One or two buttons, or a switch.' }
  ];
</script>

<ComponentDoc
  title="Action row"
  truncates
  {props}
  guide={['Name the thing, and put the verb on the button.', 'Say the same thing twice.']}
>
  <StateGrid columns={2}>
    <State label="Label and button" align="fill">
      <ActionRow label="Deploy key"><Button>Copy key</Button></ActionRow>
    </State>
    <State label="With a hint" align="fill">
      <ActionRow label="Password" hint="Last changed 12 March">
        <Button>Change password</Button>
      </ActionRow>
    </State>
    <State label="Two actions" align="fill">
      <ActionRow label="Webhook secret" hint="Used by 2 repositories">
        <IconButton icon={Copy} label="Copy secret" variant="secondary" />
        <IconButton icon={RefreshCw} label="Replace secret" variant="secondary" />
      </ActionRow>
    </State>
    <State label="Destructive" align="fill">
      <ActionRow label="Storefront" hint="3 volumes and 2 domains">
        <Button variant="danger">Delete app</Button>
      </ActionRow>
    </State>
    <State label="Live" align="fill">
      <ActionRow label="Deploys" hint={paused ? 'Paused' : 'On every push to main'}>
        <Button class="w-32" onclick={() => (paused = !paused)}
          >{paused ? 'Resume' : 'Pause'} deploys</Button
        >
      </ActionRow>
    </State>
    <State label="Long text" align="fill">
      <ActionRow
        label="Connection string for orders-primary-eu-west-1-production"
        hint="Reachable from every app in this project and from the two networks you allowed"
      >
        <Button>Copy string</Button>
      </ActionRow>
    </State>
    <State label="In a card" align="fill">
      <Card title="Access">
        <div class="grid gap-4">
          <ActionRow label="Public address" hint="shop.example.com">
            <Switch checked aria-label="Public address" />
          </ActionRow>
          <ActionRow label="Password" hint="Last changed 12 March">
            <Button size="sm">Change password</Button>
          </ActionRow>
        </div>
      </Card>
    </State>
  </StateGrid>

  {#snippet good()}
    <div class="w-full">
      <ActionRow label="Password" hint="Last changed 12 March"
        ><Button>Change password</Button></ActionRow
      >
    </div>
  {/snippet}
  {#snippet bad()}
    <div class="w-full">
      <ActionRow label="Change password" hint="Click the button to change your password"
        ><Button>Change password</Button></ActionRow
      >
    </div>
  {/snippet}
</ComponentDoc>
