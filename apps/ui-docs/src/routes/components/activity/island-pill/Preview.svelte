<script lang="ts">
  import { IslandPill, StatusDot, type IslandTone } from '@orchardlabs/ui';
  import { META } from '../pill';

  const PODS: { name: string; tone: IslandTone; fact: string }[] = [
    { name: 'web-1', tone: 'ok', fact: '318 MB' },
    { name: 'web-2', tone: 'warn', fact: 'Starting' },
    { name: 'web-3', tone: 'bad', fact: 'Crashing' }
  ];
</script>

<div class="grid w-full max-w-72 gap-2">
  {#each PODS as pod (pod.name)}
    <IslandPill tone={pod.tone} label="{pod.name}, {pod.fact}" onclick={() => {}}>
      <StatusDot meta={META[pod.tone]} size={8} />
      <span class="text-callout text-fg">{pod.name}</span>
      <span class="ml-auto text-caption text-muted">{pod.fact}</span>
    </IslandPill>
  {/each}
</div>
