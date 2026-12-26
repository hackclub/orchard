<script lang="ts">
  import { ConfirmDialog, Dialog, DialogIntro } from '@orchardlabs/ui';
  import { CircleCheck } from 'lucide-svelte';
  import { ComponentDoc, State, StateGrid } from '$lib';
  import DemoButton from '../DemoButton.svelte';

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

  const usage = `<script lang="ts">
  import { ConfirmDialog, Dialog } from '@orchardlabs/ui';

  let editing = $state(false);
  let removing = $state(false);
</${'script'}>

<button type="button" onclick={() => (editing = true)}>Rename</button>

<Dialog bind:open={editing} title="Rename project">
  <label>Name <input name="name" /></label>
  {#snippet footer()}
    <button type="button" onclick={() => (editing = false)}>Cancel</button>
    <button type="button" onclick={save}>Save</button>
  {/snippet}
</Dialog>

<ConfirmDialog
  bind:open={removing}
  title="Delete project"
  description="This removes every deployment in it."
  confirmText="riverside"
  onconfirm={remove}
/>`;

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
      default: 'md',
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
</script>

<ComponentDoc
  title="Dialog"
  description="Holds one task over the page until it is finished or closed."
  {usage}
  {props}
>
  <StateGrid>
    <State label="Title, body and footer">
      <DemoButton onclick={() => (basic = true)}>Rename project</DemoButton>
    </State>
    <State label="Long content scrolls">
      <DemoButton onclick={() => (long = true)}>Edit settings</DemoButton>
    </State>
    <State label="Centred intro">
      <DemoButton onclick={() => (intro = true)}>Finish setup</DemoButton>
    </State>
    <State label="Must be answered">
      <DemoButton onclick={() => (locked = true)}>Show recovery code</DemoButton>
    </State>
    <State label="Destructive confirm">
      <DemoButton onclick={() => (confirm = true)}>Delete deployment</DemoButton>
    </State>
    <State label="Destructive confirm, name typed first">
      <DemoButton onclick={() => (typed = true)}>Delete project</DemoButton>
    </State>
    <State label="Confirm without danger">
      <DemoButton onclick={() => (caution = true)}>Restart service</DemoButton>
    </State>
  </StateGrid>
  <p class="text-callout text-muted" class:mt-4={outcome} role="status">{outcome}</p>
</ComponentDoc>

<Dialog
  bind:open={basic}
  title="Rename project"
  description="The address stays the same."
  size="sm"
>
  <label class="grid gap-1.5 text-callout text-muted">
    Name
    <input
      class="h-9 w-full rounded-control border border-edge bg-surface px-3 text-body text-fg"
      value="riverside"
    />
  </label>
  {#snippet footer()}
    <DemoButton onclick={() => (basic = false)}>Cancel</DemoButton>
    <DemoButton primary onclick={() => (basic = false)}>Save</DemoButton>
  {/snippet}
</Dialog>

<Dialog bind:open={long} title="Edit settings">
  <div class="grid gap-4">
    {#each settings as name (name)}
      <label class="grid gap-1.5 text-callout text-muted">
        {name}
        <input
          class="h-9 w-full rounded-control border border-edge bg-surface px-3 text-body text-fg"
        />
      </label>
    {/each}
  </div>
  {#snippet footer()}
    <DemoButton onclick={() => (long = false)}>Cancel</DemoButton>
    <DemoButton primary onclick={() => (long = false)}>Save</DemoButton>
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
    <DemoButton onclick={() => (intro = false)}>Close</DemoButton>
    <DemoButton primary onclick={() => (intro = false)}>Add domain</DemoButton>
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
    <DemoButton primary onclick={() => (locked = false)}>I saved it</DemoButton>
  {/snippet}
</Dialog>

<ConfirmDialog
  bind:open={confirm}
  title="Delete deployment"
  description="The site stops at once and its logs are removed."
  onconfirm={() => (outcome = 'Deployment deleted')}
  oncancel={() => (outcome = 'Nothing was deleted')}
/>

<ConfirmDialog
  bind:open={typed}
  title="Delete project"
  description="This removes every deployment and database in it."
  confirmText="riverside"
  confirmLabel="Delete project"
  onconfirm={() => (outcome = 'Project deleted')}
  oncancel={() => (outcome = 'Nothing was deleted')}
/>

<ConfirmDialog
  bind:open={caution}
  title="Restart service"
  description="Requests wait for a few seconds while it starts."
  confirmLabel="Restart"
  danger={false}
  onconfirm={() => {
    restarts += 1;
    outcome = restarts === 1 ? 'Service restarted' : `Service restarted ${restarts} times`;
  }}
  oncancel={() => (outcome = 'Nothing was restarted')}
/>
