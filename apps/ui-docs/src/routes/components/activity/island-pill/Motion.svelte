<script lang="ts">
  import { IslandPill, StatusDot, type IslandTone } from '@orchardlabs/ui';
  import { META } from '../pill';

  let { turn }: { turn: number } = $props();

  const STATES: { tone: IslandTone; fact: string }[] = [
    { tone: 'ok', fact: '318 MB' },
    { tone: 'warn', fact: 'Starting' },
    { tone: 'bad', fact: 'Crashing' }
  ];
  const pods = $derived(
    ['web-1', 'web-2', 'web-3'].map((name, i) => ({ name, ...STATES[(i + turn) % STATES.length] }))
  );
</script>

<div class="grid w-full max-w-72 gap-2">
  {#each pods as pod (pod.name)}
    <IslandPill tone={pod.tone} label="{pod.name}, {pod.fact}" onclick={() => {}}>
      <StatusDot meta={META[pod.tone]} size={8} />
      <span class="text-callout text-fg">{pod.name}</span>
      <span class="ml-auto text-caption text-muted">{pod.fact}</span>
    </IslandPill>
  {/each}
</div>
