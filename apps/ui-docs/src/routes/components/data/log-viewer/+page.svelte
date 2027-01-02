<script lang="ts">
  import { Button, Dialog, LogViewer } from '@orchardlabs/ui';
  import type { LogLine } from '@orchardlabs/ui/components/data/types.ts';
  import { onMount } from 'svelte';
  import { ComponentDoc, State, StateGrid } from '$lib';
  import { capsOf } from '$lib/shortcut';
  import { makeLogs, NOW } from '../samples';

  let apple = $state(false);
  let open = $state(false);
  const mod = (key: string) => (apple ? `⌘${key}` : `Ctrl ${key}`);

  onMount(() => {
    apple = capsOf('mod+k').startsWith('⌘');
  });

  const props = [
    {
      name: 'lines',
      type: 'LogLine[]',
      description:
        'Each has a unique id and text, and can have a time, level, source and number. parseLogs makes them from raw output.'
    },
    { name: 'label', type: 'string', default: "'Logs'", description: 'Accessible name.' },
    {
      name: 'height',
      type: 'string',
      default: "'24rem'",
      description: 'Any CSS height. 100% needs a parent with a height.'
    },
    {
      name: 'toolbar',
      type: 'boolean',
      default: 'true',
      description: 'Search, filters, wrap, copy and download.'
    },
    {
      name: 'framed',
      type: 'boolean',
      default: 'true',
      description: 'Draws the background, edge and corners. Turn it off inside a card.'
    },
    {
      name: 'precise',
      type: 'boolean',
      default: 'false',
      description: 'Shows milliseconds.'
    },
    {
      name: 'wrap',
      type: 'boolean',
      default: 'true',
      description: 'Wraps long lines. Can be bound.'
    },
    {
      name: 'following',
      type: 'boolean',
      default: 'true',
      description: 'Stays at the newest line. Scrolling up or selecting turns it off. Can be bound.'
    },
    {
      name: 'filters',
      type: 'Partial<LogFilters>',
      description: 'query, level, source, range, from and to. Can be bound.'
    },
    {
      name: 'onfilter',
      type: '(filters) => void',
      description: 'Called 300 ms after a filter changes, to search on a server.'
    },
    {
      name: 'loading',
      type: 'boolean',
      default: 'false',
      description: 'Shown while there are no lines.'
    },
    {
      name: 'error',
      type: 'string | null',
      default: 'null',
      description: 'Shown under the lines, which stay.'
    },
    {
      name: 'onretry',
      type: '() => void',
      description: 'Adds a Try again button when nothing could load.'
    },
    {
      name: 'onloadearlier',
      type: '() => Promise<void> | void',
      description: 'Called near the top. The line being read keeps its place.'
    },
    {
      name: 'loadingEarlier',
      type: 'boolean',
      default: 'false',
      description: 'Shows a spinner above the first line.'
    },
    {
      name: 'atStart',
      type: 'boolean',
      default: 'false',
      description: 'There is nothing earlier to load.'
    },
    {
      name: 'onexport',
      type: "(format: 'text' | 'ndjson') => void",
      description: 'Adds exports of every matching line to Download.'
    },
    {
      name: 'filename',
      type: 'string',
      default: "'logs'",
      description: 'Name of the download, without .log.'
    },
    {
      name: 'sourceLabel',
      type: 'string',
      default: "'Source'",
      description: 'What a source is here, such as Pod or Step.'
    },
    {
      name: 'formatTime',
      type: '(time: number) => string',
      description: 'Writes the time of a line, for example in UTC. Without it, local HH:MM:SS.'
    },
    {
      name: 'formatText',
      type: '(text: string) => string',
      description:
        'Changes how the words of a line are drawn. Search looks at the drawn words. Copy and download keep the original.'
    },
    {
      name: 'notice',
      type: 'Snippet',
      description: 'A pill over the lines, such as Paused with a Resume button.'
    },
    {
      name: 'expandable',
      type: 'boolean',
      default: 'true',
      description: 'Adds the expand button. It needs the frame.'
    },
    {
      name: 'expanded',
      type: 'boolean',
      default: 'false',
      description: 'Covers the window. Can be bound.'
    },
    { name: 'caption', type: 'string', description: 'Where the lines come from.' },
    { name: 'empty', type: 'Snippet', description: 'Replaces "No output yet".' }
  ];

  const keys = $derived([
    { keys: [mod('F')], action: 'Searches the lines' },
    { keys: [mod('A')], action: 'Selects every line' },
    { keys: ['⇧↓', '⇧↑'], action: 'Selects line by line' },
    { keys: [mod('C')], action: 'Copies the selected lines' },
    { keys: ['E', '⇧E'], action: 'Goes to the next or previous error' },
    { keys: ['Escape'], action: 'Clears the selection' }
  ]);

  const few = makeLogs(18);
  const many = makeLogs(10_000);
  const failed: LogLine[] = [
    { id: 1, number: 41, text: 'Building storefront' },
    { id: 2, number: 42, text: 'npm warn deprecated inflight@1.0.6: This module leaks memory' },
    { id: 3, number: 43, text: "error TS2339: Property 'total' does not exist on type 'Cart'." },
    { id: 4, number: 44, text: 'Build stopped after 41 s' }
  ];
  const packed: LogLine[] = [
    ...few.slice(0, 3),
    {
      id: 'packed',
      level: 'error',
      source: 'web',
      time: NOW,
      text: `Rejected payload ${JSON.stringify({ items: Array.from({ length: 160 }, (_, i) => ({ sku: `apple-pie-${i}` })) })}`
    }
  ];
  const wide: LogLine[] = [
    {
      id: 1,
      time: NOW - 4000,
      level: 'info',
      source: 'web',
      text: '注文 80214 を受け付けました。合計 ¥1,480、配送先は東京都渋谷区神南一丁目です。'
    },
    {
      id: 2,
      time: NOW - 3000,
      level: 'warn',
      source: 'web',
      text: 'Livraison retardée à Orléans : 30 min · créneau 14:00–16:00 · code « ÉTÉ »'
    },
    {
      id: 3,
      time: NOW - 2000,
      source: 'web',
      text: 'digest sha256:9f86d081884c7d659a2feaa0c55ad015a3bf4f1b2b0b822cd15d6c15b0f00a08'
    },
    { id: 4, time: NOW - 1000, level: 'debug', source: 'web', text: 'مرحبا من المتجر' }
  ];
  const plain = few.slice(0, 6).map(({ id, text }) => ({ id, text }));
  const utc = (time: number) =>
    `${new Date(time).toISOString().slice(0, 19).replace('T', ' ')} UTC`;

  const range = { range: 'custom' as const, from: NOW - 12_000, to: NOW };
</script>

<ComponentDoc
  title="Log viewer"
  {props}
  guide={[
    'Keep the lines on screen when the source goes away, and say so under them.',
    'Replace what someone is reading with an error.'
  ]}
  {keys}
>
  <StateGrid columns={1}>
    <State align="fill" label="10,000 lines"><LogViewer lines={many} height="20rem" /></State>
    <State align="fill" label="Long lines, not wrapped">
      <LogViewer lines={few} wrap={false} height="14rem" />
    </State>
    <State align="fill" label="Very long line, wrapped">
      <LogViewer lines={packed} toolbar={false} following={false} height="14rem" />
    </State>
    <State align="fill" label="Very long line, not wrapped">
      <LogViewer lines={packed} wrap={false} following={false} height="10rem" />
    </State>
    <State align="fill" label="Milliseconds, a caption and exports">
      <LogViewer
        lines={few}
        precise
        caption="Searching stored logs"
        onexport={() => {}}
        height="12rem"
      />
    </State>
    <State align="fill" label="Times in UTC">
      <LogViewer lines={few} formatTime={utc} expandable={false} height="12rem" />
    </State>
    <State align="fill" label="No frame">
      <LogViewer lines={few} framed={false} height="12rem" />
    </State>
    <State align="fill" label="Paused">
      <LogViewer lines={few} height="12rem">
        {#snippet notice()}Paused <Button size="sm" variant="ghost">Resume</Button>{/snippet}
      </LogViewer>
    </State>
    <State align="fill" label="Other alphabets, and a line without a level">
      <LogViewer lines={wide} height="12rem" />
    </State>
    <State align="fill" label="Search">
      <LogViewer lines={many} filters={{ query: 'order 80214' }} height="12rem" />
    </State>
    <State align="fill" label="Filters">
      <LogViewer
        lines={few}
        filters={{ level: 'warn', source: 'worker', ...range }}
        height="12rem"
      />
    </State>
  </StateGrid>
  <StateGrid columns={2}>
    <State align="fill" label="Numbers, levels guessed from the text">
      <LogViewer lines={failed} toolbar={false} height="8rem" />
    </State>
    <State align="fill" label="Text only">
      <LogViewer lines={plain} toolbar={false} height="8rem" />
    </State>
    <State align="fill" label="Error">
      <LogViewer
        lines={few}
        toolbar={false}
        error="web-7f9c is gone. Its last lines are above."
        height="10rem"
      />
    </State>
    <State align="fill" label="Start of logs">
      <LogViewer lines={few} toolbar={false} atStart following={false} height="10rem" />
    </State>
    <State align="fill" label="No match">
      <LogViewer lines={few} filters={{ query: 'refund' }} height="14rem" />
    </State>
    <State label="In a dialog">
      <Button onclick={() => (open = true)}>Show request logs</Button>
      <Dialog bind:open title="Request logs" size="lg">
        <LogViewer lines={few} height="16rem" />
      </Dialog>
    </State>
    <State align="fill" label="Empty"><LogViewer lines={[]} height="14rem" /></State>
    <State align="fill" label="Loading">
      <LogViewer lines={[]} loading toolbar={false} height="8rem" />
    </State>
    <State align="fill" label="Loading earlier lines">
      <LogViewer lines={few} toolbar={false} loadingEarlier following={false} height="10rem" />
    </State>
    <State align="fill" label="Failed to load">
      <LogViewer
        lines={[]}
        error="The log store did not answer."
        onretry={() => {}}
        height="14rem"
      />
    </State>
  </StateGrid>

  {#snippet good()}
    <LogViewer
      lines={few}
      toolbar={false}
      error="web-7f9c is gone. Its last lines are above."
      height="10rem"
    />
  {/snippet}
  {#snippet bad()}
    <LogViewer lines={[]} toolbar={false} error="web-7f9c is gone" height="10rem" />
  {/snippet}
</ComponentDoc>
