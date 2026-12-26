<script lang="ts">
  import { Sheet } from '@orchardlabs/ui';
  import { ComponentDoc, State, StateGrid } from '$lib';
  import DemoButton from '../DemoButton.svelte';

  let right = $state(false);
  let left = $state(false);
  let bottom = $state(false);
  let long = $state(false);

  const lines = Array.from({ length: 60 }, (_, i) => ({
    id: i,
    time: `12:${String(i % 60).padStart(2, '0')}:07`,
    text: i % 9 === 4 ? 'Retrying the connection to the database' : `Handled request ${1200 + i}`
  }));

  const usage = `<script lang="ts">
  import { Sheet } from '@orchardlabs/ui';

  let open = $state(false);
</${'script'}>

<button type="button" onclick={() => (open = true)}>Details</button>

<Sheet bind:open title="Details" side="right">
  <p>Anything that needs more room than a menu.</p>
</Sheet>`;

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
      description: 'Edge it slides in from.'
    },
    { name: 'size', type: "'sm' | 'md' | 'lg'", default: 'md', description: 'Width at the sides.' },
    {
      name: 'dismissable',
      type: 'boolean',
      default: 'true',
      description: 'Whether Escape and a click outside close it.'
    },
    { name: 'onclose', type: '() => void', description: 'Called when someone closes it.' },
    { name: 'footer', type: 'Snippet', description: 'Buttons that stay put while text scrolls.' }
  ];
</script>

<ComponentDoc
  title="Sheet"
  description="Slides in from an edge for details or a longer form."
  {usage}
  {props}
>
  <StateGrid>
    <State label="From the right">
      <DemoButton onclick={() => (right = true)}>Open details</DemoButton>
    </State>
    <State label="From the left">
      <DemoButton onclick={() => (left = true)}>Open filters</DemoButton>
    </State>
    <State label="From the bottom">
      <DemoButton onclick={() => (bottom = true)}>Open share options</DemoButton>
    </State>
    <State label="Long content scrolls">
      <DemoButton onclick={() => (long = true)}>Open logs</DemoButton>
    </State>
  </StateGrid>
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
    <DemoButton onclick={() => (right = false)}>Close</DemoButton>
    <DemoButton primary onclick={() => (right = false)}>Redeploy</DemoButton>
  {/snippet}
</Sheet>

<Sheet bind:open={left} title="Filters" side="left" size="sm">
  <div class="grid gap-3 text-body text-fg">
    {#each ['Live', 'Building', 'Failed', 'Stopped'] as name (name)}
      <label class="flex items-center gap-2"><input type="checkbox" checked /> {name}</label>
    {/each}
  </div>
</Sheet>

<Sheet bind:open={bottom} title="Share" side="bottom">
  <div class="flex flex-wrap gap-2">
    <DemoButton onclick={() => (bottom = false)}>Copy link</DemoButton>
    <DemoButton onclick={() => (bottom = false)}>Invite someone</DemoButton>
  </div>
</Sheet>

<Sheet bind:open={long} title="Logs" size="lg">
  <ol class="m-0 grid list-none gap-1.5 p-0 font-mono text-caption">
    {#each lines as line (line.id)}
      <li class="flex gap-3">
        <span class="text-muted">{line.time}</span>
        <span class="min-w-0 text-fg">{line.text}</span>
      </li>
    {/each}
  </ol>
</Sheet>
