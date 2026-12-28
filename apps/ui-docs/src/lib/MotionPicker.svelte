<script lang="ts">
  import { IconButton, Menu, MenuItem, SegmentedControl } from '@orchardlabs/ui';
  import { Gauge } from 'lucide-svelte';
  import { motion } from './motion.svelte';

  let { compact = false }: { compact?: boolean } = $props();

  const options = [
    { value: 'full', label: 'Full', tip: 'Everything moves' },
    { value: 'reduced', label: 'Reduced', tip: 'Fades only' },
    { value: 'off', label: 'Off', tip: 'No motion' }
  ];
  const name = $derived(motion.following ? 'Motion, following your system' : 'Motion');
</script>

{#if compact}
  <Menu label="Motion" placement="bottom-end">
    {#snippet trigger(attrs, open)}
      <IconButton {...attrs} icon={Gauge} label={name} data-open={open || undefined} />
    {/snippet}
    {#each options as { value, label } (value)}
      <MenuItem checked={motion.level === value} onclick={() => motion.set(value)}>{label}</MenuItem
      >
    {/each}
  </Menu>
{:else}
  <span class="system">Following system</span>
  <span data-testid="motion-picker">
    <SegmentedControl {options} label={name} value={motion.level} onchange={(v) => motion.set(v)} />
  </span>
{/if}

<style>
  .system {
    display: none;
    color: var(--material-text-muted);
    font-size: var(--text-callout);
    white-space: nowrap;
  }
  :global(html[data-motion-system]) .system {
    display: inline;
  }
</style>
