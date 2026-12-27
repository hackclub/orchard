<script lang="ts">
  import { IslandPill, StatusDot, type IslandTone } from '@orchardlabs/ui';
  import { ComponentDoc, State, StateGrid } from '$lib';
  import { LONG } from '../demo';
  import { META } from '../pill';

  let open = $state(false);

  const props = [
    {
      name: 'tone',
      type: "'ok' | 'warn' | 'bad'",
      default: "'ok'",
      description: 'How the thing it stands for is doing.'
    },
    { name: 'label', type: 'string', description: 'Name and state, read out for the button.' },
    {
      name: 'expanded',
      type: 'boolean',
      default: 'false',
      description: 'Set while its sheet is open.'
    },
    {
      name: 'element',
      type: 'HTMLButtonElement',
      description: 'The button. Bind it and hand it to the sheet as origin.'
    },
    { name: 'onclick', type: '() => void', description: 'Opens the sheet.' },
    { name: 'children', type: 'Snippet', description: 'A status dot, a name and one fact.' }
  ];
  const keys = [{ keys: ['Enter', 'Space'], action: 'Opens the sheet' }];
</script>

{#snippet face(tone: IslandTone, name: string, fact: string)}
  <StatusDot meta={META[tone]} size={8} />
  <span class="min-w-0 truncate text-callout text-fg">{name}</span>
  <span class="ml-auto shrink-0 text-caption text-muted">{fact}</span>
{/snippet}

<ComponentDoc
  title="Island pill"
  truncates
  {props}
  {keys}
  guide={['Show a name and the one fact that matters.', 'Put buttons inside the pill.']}
>
  <StateGrid columns={2}>
    <State label="Ok" align="fill">
      <IslandPill label="web-1, ready" onclick={() => {}}
        >{@render face('ok', 'web-1', '42m, 318 MB')}</IslandPill
      >
    </State>
    <State label="Warn" align="fill">
      <IslandPill tone="warn" label="web-2, starting" onclick={() => {}}
        >{@render face('warn', 'web-2', 'Starting')}</IslandPill
      >
    </State>
    <State label="Bad" align="fill">
      <IslandPill tone="bad" label="web-3, crashing" onclick={() => {}}
        >{@render face('bad', 'web-3', 'Crashing, 6 restarts')}</IslandPill
      >
    </State>
    <State label="Live, click to expand" align="fill">
      <IslandPill expanded={open} label="web-1" onclick={() => (open = !open)}
        >{@render face('ok', 'web-1', open ? 'Expanded' : 'Collapsed')}</IslandPill
      >
    </State>
    <State label="Long text" align="fill">
      <IslandPill label="{LONG}, ready" onclick={() => {}}
        >{@render face('ok', LONG, '42m, 318 MB')}</IslandPill
      >
    </State>
  </StateGrid>

  {#snippet good()}
    <div class="w-full max-w-72">
      <IslandPill label="web-1, ready" onclick={() => {}}
        >{@render face('ok', 'web-1', '318 MB')}</IslandPill
      >
    </div>
  {/snippet}
  {#snippet bad()}
    <div class="w-full max-w-72">
      <IslandPill label="web-1" onclick={() => {}}>
        {@render face('ok', 'web-1', 'Restart  Delete')}
      </IslandPill>
    </div>
  {/snippet}
</ComponentDoc>
