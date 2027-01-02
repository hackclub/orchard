<script lang="ts">
  import {
    Button,
    ConfirmDialog,
    Dialog,
    DialogIntro,
    Dropdown,
    Field,
    Input
  } from '@orchardlabs/ui';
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
  let domain = $state(false);
  let step = $state<'name' | 'records'>('name');
  let invite = $state(false);
  let role = $state('member');
  let wide = $state<'lg' | 'xl' | null>(null);

  const roles = [
    { value: 'owner', label: 'Owner', description: 'Billing, members and every project' },
    { value: 'member', label: 'Member', description: 'Deploys and changes settings' },
    { value: 'viewer', label: 'Viewer', description: 'Reads logs and metrics' }
  ];

  const records = [
    { type: 'A', name: '@', value: '203.0.113.42' },
    { type: 'CNAME', name: 'www', value: 'riverside.orchard.example' },
    { type: 'TXT', name: '_verify', value: 'orchard-site=7f3k9d' }
  ];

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
      description: 'Widest it gets: 352, 448, 640 or 896. A phone leaves 16 on each side instead.'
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
    <State label="Large">
      <Button onclick={() => (wide = 'lg')}>Compare plans</Button>
    </State>
    <State label="Extra large">
      <Button onclick={() => (wide = 'xl')}>Review changes</Button>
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
    <State label="Two steps, resizes between them">
      <Button
        onclick={() => {
          step = 'name';
          domain = true;
        }}>Add domain</Button
      >
    </State>
    <State label="A list opened from it">
      <Button onclick={() => (invite = true)}>Invite member</Button>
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

<Dialog
  open={wide !== null}
  title={wide === 'xl' ? 'Review changes' : 'Compare plans'}
  description="Nothing changes until you save."
  size={wide ?? 'lg'}
  onclose={() => (wide = null)}
>
  <dl class="m-0 grid gap-3 text-body sm:grid-cols-2">
    {#each [['Memory', '512 MB to 1 GB'], ['Replicas', '2 to 3'], ['Region', 'Frankfurt'], ['Backups', 'Daily at 03:00']] as [name, value] (name)}
      <div class="flex justify-between gap-4">
        <dt class="text-muted">{name}</dt>
        <dd class="m-0 min-w-0 truncate text-fg">{value}</dd>
      </div>
    {/each}
  </dl>
  {#snippet footer()}
    <Button onclick={() => (wide = null)}>Cancel</Button>
    <Button variant="primary" onclick={() => (wide = null)}>Save changes</Button>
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

<Dialog
  bind:open={domain}
  title="Add a domain"
  description={step === 'name' ? 'Use an address you own.' : 'Add these where you bought it.'}
  size="sm"
>
  {#if step === 'name'}
    <Field label="Domain"><Input value="shop.example.com" /></Field>
  {:else}
    <dl class="m-0 grid gap-[var(--gap-group)]">
      {#each records as record (record.type)}
        <div class="grid gap-[var(--gap-hint)]">
          <dt class="text-callout text-muted">{record.type} {record.name}</dt>
          <dd class="m-0 truncate font-mono text-body text-fg">{record.value}</dd>
        </div>
      {/each}
    </dl>
  {/if}
  {#snippet footer()}
    {#if step === 'name'}
      <Button onclick={() => (domain = false)}>Cancel</Button>
      <Button variant="primary" onclick={() => (step = 'records')}>Next</Button>
    {:else}
      <Button onclick={() => (step = 'name')}>Back</Button>
      <Button variant="primary" onclick={() => (domain = false)}>Check records</Button>
    {/if}
  {/snippet}
</Dialog>

<Dialog
  bind:open={invite}
  title="Invite a member"
  description="They get an email with a link."
  size="sm"
>
  <div class="grid gap-[var(--gap-group)]">
    <Field label="Email"><Input type="email" value="ada@example.com" /></Field>
    <Dropdown list="control" bind:value={role} options={roles} ariaLabel="Role" />
  </div>
  {#snippet footer()}
    <Button onclick={() => (invite = false)}>Cancel</Button>
    <Button variant="primary" onclick={() => (invite = false)}>Send invite</Button>
  {/snippet}
</Dialog>
