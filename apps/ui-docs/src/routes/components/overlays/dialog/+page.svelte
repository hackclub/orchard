<script lang="ts">
  import { Button, ConfirmDialog, Dialog, DialogIntro, Field, Input } from '@orchardlabs/ui';
  import { ComponentDoc, State, StateGrid } from '$lib';
  import Panel from '$lib/Panel.svelte';
  import { CircleCheck } from 'lucide-svelte';

  let basic = $state(false);
  let long = $state(false);
  let intro = $state(false);
  let locked = $state(false);
  let confirm = $state(false);
  let restarts = $state(0);
  let typed = $state(false);
  let caution = $state(false);
  let outcome = $state('');

  const settings = [
    'Build command',
    'Start command',
    'Root folder',
    'Health check path',
    'Port',
    'Memory limit',
    'CPU limit',
    'Restart policy',
    'Log retention',
    'Custom domain',
    'Webhook URL',
    'Release command'
  ];

  const props = [
    {
      name: 'open',
      type: 'boolean',
      default: 'false',
      description: 'Whether it is open. Bindable.'
    },
    { name: 'title', type: 'string', description: 'Heading, and the name read out.' },
    { name: 'description', type: 'string', description: 'A line under the title.' },
    {
      name: 'size',
      type: "'sm' | 'md' | 'lg' | 'xl'",
      default: "'md'",
      description: 'Widest it gets. It always fits the screen.'
    },
    {
      name: 'dismissable',
      type: 'boolean',
      default: 'closable',
      description: 'Whether Escape and a click outside close it.'
    },
    {
      name: 'closable',
      type: 'boolean',
      default: 'true',
      description: 'Shows the close button.'
    },
    { name: 'onclose', type: '() => void', description: 'Called when someone closes it.' },
    { name: 'footer', type: 'Snippet', description: 'Buttons that stay put while text scrolls.' },
    {
      name: 'ConfirmDialog confirmText',
      type: 'string',
      description: 'Text to type before the confirm button turns on.'
    },
    {
      name: 'ConfirmDialog danger',
      type: 'boolean',
      default: 'true',
      description: 'Colours the confirm button as destructive and starts on Cancel.'
    },
    {
      name: 'ConfirmDialog onconfirm',
      type: '() => void',
      description: 'Called on confirm. The dialog closes itself.'
    }
  ];

  const keys = [
    { keys: ['Esc'], action: 'Closes the dialog and cancels' },
    { keys: ['Tab'], action: 'Moves through the controls inside it' }
  ];
</script>

<ComponentDoc
  title="Dialog"
  description="Holds one task over the page until it is finished or closed."
  {props}
  guide={['Name the action on the button.', 'Make people reread the title to answer.']}
  {keys}
>
  <StateGrid>
    <State label="Title, body and footer">
      <Button onclick={() => (basic = true)}>Rename project</Button>
    </State>
    <State label="Long content scrolls">
      <Button onclick={() => (long = true)}>Edit settings</Button>
    </State>
    <State label="Centred intro">
      <Button onclick={() => (intro = true)}>Finish setup</Button>
    </State>
    <State label="Must be answered">
      <Button onclick={() => (locked = true)}>Show recovery code</Button>
    </State>
    <State label="Destructive confirm">
      <Button onclick={() => (confirm = true)}>Delete deployment</Button>
    </State>
    <State label="Destructive confirm, name typed first">
      <Button onclick={() => (typed = true)}>Delete project</Button>
    </State>
    <State label="Confirm without danger">
      <Button onclick={() => (caution = true)}>Restart service</Button>
    </State>
  </StateGrid>
  <p class="text-callout text-muted" class:sr-only={!outcome} role="status">{outcome}</p>

  {#snippet good()}
    <Panel title="Delete storefront" text="The site stops at once.">
      {#snippet footer()}
        <Button size="sm">Cancel</Button>
        <Button size="sm" variant="danger">Delete project</Button>
      {/snippet}
    </Panel>
  {/snippet}
  {#snippet bad()}
    <Panel title="Are you sure?" text="Please confirm that you want to continue.">
      {#snippet footer()}
        <Button size="sm">No</Button>
        <Button size="sm" variant="danger">Yes</Button>
      {/snippet}
    </Panel>
  {/snippet}
</ComponentDoc>

<Dialog
  bind:open={basic}
  title="Rename project"
  description="The address stays the same."
  size="sm"
>
  <Field label="Name"><Input value="riverside" /></Field>
  {#snippet footer()}
    <Button onclick={() => (basic = false)}>Cancel</Button>
    <Button variant="primary" onclick={() => (basic = false)}>Save name</Button>
  {/snippet}
</Dialog>

<Dialog bind:open={long} title="Edit settings">
  <div class="grid gap-4">
    {#each settings as name (name)}
      <Field label={name}><Input /></Field>
    {/each}
  </div>
  {#snippet footer()}
    <Button onclick={() => (long = false)}>Cancel</Button>
    <Button variant="primary" onclick={() => (long = false)}>Save settings</Button>
  {/snippet}
</Dialog>

<Dialog bind:open={intro} labelledby="intro-title" size="sm">
  <DialogIntro
    id="intro-title"
    title="Your site is live"
    description="It is on its own address now. Share it, or add a domain you own."
    icon={CircleCheck}
    tone="success"
  />
  {#snippet footer()}
    <Button onclick={() => (intro = false)}>Close</Button>
    <Button variant="primary" onclick={() => (intro = false)}>Add domain</Button>
  {/snippet}
</Dialog>

<Dialog
  bind:open={locked}
  title="Save your recovery code"
  description="It is shown once."
  size="sm"
  closable={false}
>
  <p class="m-0 font-mono text-body text-fg">maple-harbor-lantern-42</p>
  {#snippet footer()}
    <Button variant="primary" onclick={() => (locked = false)}>Hide code</Button>
  {/snippet}
</Dialog>

<ConfirmDialog
  bind:open={confirm}
  title="Delete storefront-7f3k9d"
  description="The site stops at once and its logs are removed."
  confirmLabel="Delete deployment"
  onconfirm={() => (outcome = 'Deployment deleted')}
  oncancel={() => (outcome = 'Nothing was deleted')}
/>

<ConfirmDialog
  bind:open={typed}
  title="Delete riverside"
  description="This removes every deployment and database in it."
  confirmText="riverside"
  confirmLabel="Delete project"
  onconfirm={() => (outcome = 'Project deleted')}
  oncancel={() => (outcome = 'Nothing was deleted')}
/>

<ConfirmDialog
  bind:open={caution}
  title="Restart worker"
  description="Requests wait for a few seconds while it starts."
  confirmLabel="Restart service"
  danger={false}
  onconfirm={() => {
    restarts += 1;
    outcome = restarts === 1 ? 'Service restarted' : `Service restarted ${restarts} times`;
  }}
  oncancel={() => (outcome = 'Nothing was restarted')}
/>
