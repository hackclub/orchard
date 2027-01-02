<script lang="ts">
  import { Button, Console, LogViewer, StatusDot, statusMeta } from '@orchardlabs/ui';
  import type { LogAction, SessionTab } from '@orchardlabs/ui/components/data/types.ts';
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
      name: 'actions',
      type: 'LogAction[]',
      description:
        'Buttons and menus in the toolbar: id, label, icon, value, items, named, pressed and onclick. Those that do not fit go in the More menu.'
    },
    {
      name: 'tools',
      type: 'Snippet',
      description: 'Your own controls before the expand button, small. They never go in More.'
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
      name: 'animating',
      type: 'boolean',
      default: 'false',
      description:
        'True from the moment it starts to expand or collapse until its size has settled. Bind it to hold a terminal back from refitting.'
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
      description: 'Called instead of changing expanded, when you keep that state yourself.'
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
  let rang = $state('logs');
  let many = $state<SessionTab[]>(
    Array.from({ length: 12 }, (_, i) => ({
      id: `shell-${i + 1}`,
      label: i === 3 ? 'psql storefront_production on db-primary-eu-west-1' : `Shell ${i + 1}`,
      icon: SquareTerminal,
      closable: true
    }))
  );
  let picked = $state('shell-1');

  const reading = $derived<LogAction[]>([
    {
      id: 'pod',
      label: 'Pod',
      value: instance,
      items: instances.map((name) => ({
        label: name,
        checked: name === instance,
        onclick: () => (instance = name)
      }))
    },
    {
      id: 'pause',
      label: paused ? 'Resume logs' : 'Pause logs',
      icon: paused ? Play : Pause,
      onclick: () => (paused = !paused)
    }
  ]);
  const shell: LogAction = {
    id: 'shell',
    label: 'Shell',
    icon: SquareTerminal,
    named: true,
    onclick: openShell
  };

  function openShell() {
    const id = `shell-${++opened}`;
    shells = [...shells, { id, label: `Shell ${opened}`, icon: SquareTerminal, closable: true }];
    tab = id;
  }

  function drop(id: string) {
    const at = many.findIndex((shell) => shell.id === id);
    many = many.filter((shell) => shell.id !== id);
    if (picked === id) picked = (many[at] ?? many[at - 1])?.id ?? 'logs';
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
        actions={[...(tab === 'logs' ? reading : []), shell]}
        notice={tab === 'logs' && paused ? pausedNotice : undefined}
      >
        {#if tab === 'logs'}
          <LogViewer lines={logs} framed={false} height="100%" />
        {:else}
          <p class="font-mono text-caption">$ connected to {instance}</p>
        {/if}
      </Console>
    </State>
    <State align="fill" label="A tab that rang">
      <Console
        height="12rem"
        tabs={[
          { id: 'logs', label: 'Logs' },
          { id: 'killed', label: 'Killed' },
          { id: 'psql', label: 'psql', icon: SquareTerminal, bell: true }
        ]}
        bind:value={rang}
        notice={rang === 'psql' ? undefined : restartedNotice}
      >
        {#if rang === 'logs'}
          <LogViewer lines={logs.slice(0, 4)} framed={false} height="100%" />
        {:else if rang === 'killed'}
          <LogViewer lines={logs.slice(40, 43)} framed={false} height="100%" />
        {:else}
          <p class="font-mono text-caption">storefront=#</p>
        {/if}
      </Console>
    </State>
    <State align="fill" label="Many tabs">
      <div class="contents" data-truncates>
        <Console
          height="9rem"
          tabs={[{ id: 'logs', label: 'Logs' }, ...many]}
          bind:value={picked}
          onclose={drop}
        >
          <p class="font-mono text-caption">$ {picked}</p>
        </Console>
      </div>
    </State>
    <State align="fill" label="Nothing printed">
      <Console height="9rem" tabs={[{ id: 'logs', label: 'Logs' }]}>
        <LogViewer lines={[]} framed={false} height="100%" />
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

{#snippet restartedNotice()}
  <StatusDot meta={statusMeta('warning', 'Restarted')} size={8} />
  <span class="pr-2">Restarted twice</span>
{/snippet}
