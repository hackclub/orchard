<script lang="ts">
  import { Console, LogViewer, StepLogs } from '@orchardlabs/ui';
  import type { LogAction, LogLine } from '@orchardlabs/ui/components/data/types.ts';
  import { Pause, Play } from 'lucide-svelte';
  import { onMount } from 'svelte';
  import Block from '$lib/Block.svelte';
  import Page from '$lib/Page.svelte';
  import { makeLogs, NOW } from '../components/data/samples';

  const FEED = 1500;
  const stored = makeLogs(420);
  const output = stored
    .slice(0, 40)
    .map(
      ({ time, level, text }) =>
        `${new Date(time ?? NOW).toISOString()} ${level?.toUpperCase()} ${text}`
    )
    .join('\n');

  let lines = $state.raw<LogLine[]>(stored);
  let paused = $state(true);

  const actions = $derived<LogAction[]>([
    {
      id: 'pause',
      label: paused ? 'Resume logs' : 'Pause logs',
      icon: paused ? Play : Pause,
      onclick: () => (paused = !paused)
    }
  ]);

  onMount(() => {
    const timer = setInterval(() => {
      if (paused) return;
      const id = lines.length;
      lines = [...lines, { ...stored[id % stored.length], id, time: Date.now() }];
    }, FEED);
    return () => clearInterval(timer);
  });
</script>

<svelte:head><title>Logs - Orchard Design System</title></svelte:head>

<Page title="Logs">
  <Block title="Console">
    <Console height="20rem" tabs={[{ id: 'logs', label: 'Logs' }]} {actions}>
      <LogViewer {lines} filename="storefront" />
    </Console>
  </Block>
  <Block title="Log viewer">
    <LogViewer lines={stored} height="20rem" filename="storefront" />
  </Block>
  <Block title="Step logs">
    <StepLogs text={output} height="20rem" filename="build" />
  </Block>
</Page>
