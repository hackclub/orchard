<script lang="ts">
  import {
    Button,
    Console,
    IconButton,
    LogViewer,
    Menu,
    MenuItem,
    SelectTrigger,
    StatusDot,
    statusMeta
  } from '@orchardlabs/ui';
  import type { SessionTab } from '@orchardlabs/ui/components/data/types.ts';
  import { Pause, Play, SquareTerminal } from 'lucide-svelte';
  import { ComponentDoc, State, StateGrid } from '$lib';
  import { makeLogs, NOW } from '../samples';

  const props = [
    {
      name: 'tabs',
      type: 'SessionTab[]',
      description: 'Each has an id and label, and can have an icon, closable and bell.'
    },
    {
      name: 'value',
      type: 'string',
      default: "'logs'",
      description: 'The id of the open tab. Can be bound.'
    },
    {
      name: 'label',
      type: 'string',
      default: "'Console'",
      description: 'Accessible name.'
    },
    {
      name: 'tools',
      type: 'Snippet',
      description: 'Controls before the expand button, small. The first one stays left on a phone.'
    },
    {
      name: 'notice',
      type: 'Snippet',
      description: 'A pill over the output, such as Paused with a Resume button.'
    },
    {
      name: 'expanded',
      type: 'boolean',
      default: 'false',
      description: 'Covers the window. Can be bound.'
    },
    {
      name: 'height',
      type: 'string',
      default: "'100%'",
      description: 'Any CSS height. 100% needs a parent with a height.'
    },
    { name: 'onselect', type: '(id) => void', description: 'Called when someone picks a tab.' },
    {
      name: 'onclose',
      type: '(id) => void',
      description: 'Shows a close button on the closable tabs.'
    },
    {
      name: 'onexpand',
      type: '() => void',
      description: 'Replaces what the expand button does, to animate it yourself.'
    },
    { name: 'children', type: 'Snippet', description: 'The open tab: a LogViewer or a terminal.' }
  ];

  const instances = ['36e8d / web', '47084 / web'];
  const logs = makeLogs(80, NOW);

  let tab = $state('logs');
  let instance = $state(instances[0]);
  let paused = $state(false);
  let shells = $state<SessionTab[]>([]);
  let opened = 0;

  function openShell() {
    const id = `shell-${++opened}`;
    shells = [...shells, { id, label: `Shell ${opened}`, icon: SquareTerminal, closable: true }];
    tab = id;
  }

  function close(id: string) {
    shells = shells.filter((shell) => shell.id !== id);
    if (tab === id) tab = 'logs';
  }
</script>

<ComponentDoc
  title="Console"
  {props}
  keys={[
    { keys: ['←', '→'], action: 'Opens the previous or next tab' },
    { keys: ['Escape'], action: 'Leaves full screen' }
  ]}
  guide={[
    'Use it for what a running app or database prints, with its shells beside it.',
    'Put a finished log in one. A log viewer on its own is enough.'
  ]}
>
  <StateGrid columns={1}>
    <State align="fill" label="Logs and shells">
      <Console
        height="24rem"
        tabs={[{ id: 'logs', label: 'Logs' }, ...shells]}
        bind:value={tab}
        onclose={close}
        notice={tab === 'logs' && paused ? pausedNotice : undefined}
      >
        {#snippet tools()}
          {#if tab === 'logs'}
            <Menu label="Pod" placement="bottom-end">
              {#snippet trigger(attrs, open)}
                <SelectTrigger {...attrs} {open} size="sm" mono label="Pod" value={instance} />
              {/snippet}
              {#each instances as name (name)}
                <MenuItem checked={name === instance} onclick={() => (instance = name)}
                  >{name}</MenuItem
                >
              {/each}
            </Menu>
            <IconButton
              size="sm"
              icon={paused ? Play : Pause}
              label={paused ? 'Resume logs' : 'Pause logs'}
              onclick={() => (paused = !paused)}
            />
          {/if}
          <Button size="sm" icon={SquareTerminal} onclick={openShell}>Shell</Button>
        {/snippet}
        {#if tab === 'logs'}
          <LogViewer lines={logs} framed={false} height="100%" />
        {:else}
          <p class="font-mono text-caption">$ connected to {instance}</p>
        {/if}
      </Console>
    </State>
    <State align="fill" label="A tab that rang">
      <Console
        height="10rem"
        tabs={[
          { id: 'logs', label: 'Logs' },
          { id: 'killed', label: 'Killed' },
          { id: 'psql', label: 'psql', icon: SquareTerminal, bell: true }
        ]}
      >
        <LogViewer lines={logs.slice(0, 4)} framed={false} toolbar={false} height="100%" />
      </Console>
    </State>
  </StateGrid>

  {#snippet good()}
    <div class="w-full">
      <Console height="9rem" tabs={[{ id: 'logs', label: 'Logs' }]}>
        <LogViewer lines={logs.slice(0, 5)} framed={false} toolbar={false} height="100%" />
      </Console>
    </div>
  {/snippet}
  {#snippet bad()}
    <div class="w-full">
      <Console height="9rem" tabs={[{ id: 'logs', label: 'Build log' }]}>
        <p class="text-callout text-muted">Build finished 3 days ago</p>
      </Console>
    </div>
  {/snippet}
</ComponentDoc>

{#snippet pausedNotice()}
  <StatusDot meta={statusMeta('neutral', 'Paused')} size={8} />
  <span>Paused</span>
  <Button size="sm" onclick={() => (paused = false)}>Resume</Button>
{/snippet}
