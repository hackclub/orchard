<script lang="ts">
  import { Button, Checkbox, Field, Input, Sheet } from '@orchardlabs/ui';
  import { ComponentDoc, State, StateGrid } from '$lib';
  import Panel from '$lib/Panel.svelte';

  let right = $state(false);
  let left = $state(false);
  let bottom = $state(false);
  let long = $state(false);
  let kept = $state(false);

  const lines = Array.from({ length: 60 }, (_, i) => ({
    id: i,
    time: `12:${String(i % 60).padStart(2, '0')}:07`,
    text: i % 9 === 4 ? 'Retrying the connection to the database' : `Handled request ${1200 + i}`
  }));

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
      name: 'side',
      type: "'right' | 'left' | 'bottom'",
      default: 'right',
      description: 'Edge it sits on. A phone always brings it up from the bottom.'
    },
    {
      name: 'size',
      type: "'sm' | 'md' | 'lg'",
      default: 'md',
      description: 'Width at the sides: 384, 448 or 576.'
    },
    {
      name: 'dismissable',
      type: 'boolean',
      default: 'true',
      description: 'Whether Escape and a click outside close it.'
    },
    { name: 'onclose', type: '() => void', description: 'Called when someone closes it.' },
    { name: 'footer', type: 'Snippet', description: 'Buttons that stay put while text scrolls.' }
  ];

  const keys = [
    { keys: ['Esc'], action: 'Closes the sheet' },
    { keys: ['Tab'], action: 'Moves through the controls inside it' }
  ];
</script>

<ComponentDoc
  title="Sheet"
  {props}
  guide={['Keep the actions in the footer.', 'Leave them to scroll away with the form.']}
  {keys}
>
  <StateGrid>
    <State label="From the right">
      <Button onclick={() => (right = true)}>Open details</Button>
    </State>
    <State label="From the left">
      <Button onclick={() => (left = true)}>Open filters</Button>
    </State>
    <State label="From the bottom">
      <Button onclick={() => (bottom = true)}>Open share options</Button>
    </State>
    <State label="Long content scrolls">
      <Button onclick={() => (long = true)}>Open logs</Button>
    </State>
    <State label="Must be answered">
      <Button onclick={() => (kept = true)}>Rotate key</Button>
    </State>
  </StateGrid>

  {#snippet good()}
    <Panel title="Edit service">
      <Field label="Replicas"><Input value="2" /></Field>
      {#snippet footer()}
        <Button size="sm">Cancel</Button>
        <Button size="sm" variant="primary">Save service</Button>
      {/snippet}
    </Panel>
  {/snippet}
  {#snippet bad()}
    <Panel title="Edit service">
      <div><Button size="sm" variant="primary">Save service</Button></div>
      <Field label="Replicas"><Input value="2" /></Field>
    </Panel>
  {/snippet}
</ComponentDoc>

<Sheet bind:open={right} title="Deployment details" description="Live since this morning">
  <dl class="m-0 grid gap-3 text-body">
    {#each [['Branch', 'main'], ['Region', 'Frankfurt'], ['Memory', '512 MB'], ['Address', 'riverside.example.com']] as [name, value] (name)}
      <div class="flex justify-between gap-4">
        <dt class="text-muted">{name}</dt>
        <dd class="m-0 min-w-0 truncate text-fg">{value}</dd>
      </div>
    {/each}
  </dl>
  {#snippet footer()}
    <Button onclick={() => (right = false)}>Close</Button>
    <Button variant="primary" onclick={() => (right = false)}>Redeploy app</Button>
  {/snippet}
</Sheet>

<Sheet bind:open={left} title="Filters" side="left" size="sm">
  <div class="grid gap-3 text-body text-fg">
    {#each ['Live', 'Building', 'Failed', 'Stopped'] as name (name)}
      <Checkbox checked label={name} />
    {/each}
  </div>
</Sheet>

<Sheet bind:open={bottom} title="Share" side="bottom">
  <div class="flex flex-wrap gap-2">
    <Button onclick={() => (bottom = false)}>Copy link</Button>
    <Button onclick={() => (bottom = false)}>Invite someone</Button>
  </div>
</Sheet>

<Sheet bind:open={long} title="Logs" size="lg">
  <ol class="m-0 grid list-none gap-2 p-0 font-mono text-caption">
    {#each lines as line (line.id)}
      <li class="flex gap-3">
        <span class="text-muted">{line.time}</span>
        <span class="min-w-0 text-fg">{line.text}</span>
      </li>
    {/each}
  </ol>
</Sheet>

<Sheet
  bind:open={kept}
  title="Rotate key"
  description="The old key stops working at once."
  dismissable={false}
>
  <Field label="New key name"><Input value="deploy-2" /></Field>
  {#snippet footer()}
    <Button onclick={() => (kept = false)}>Keep old key</Button>
    <Button variant="primary" onclick={() => (kept = false)}>Rotate key</Button>
  {/snippet}
</Sheet>
