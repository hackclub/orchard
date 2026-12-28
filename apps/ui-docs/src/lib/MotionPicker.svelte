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
  const tips = $derived(
    options.map((option) => ({
      ...option,
      note: motion.following && option.value === motion.level ? 'Following system' : undefined
    }))
  );
  const name = $derived(motion.following ? 'Motion, following your system' : 'Motion');
</script>

{#if compact}
  <Menu label="Motion" placement="bottom-end">
    {#snippet trigger(attrs, open)}
      <IconButton {...attrs} icon={Gauge} label={name} data-open={open || undefined} />
    {/snippet}
    {#each tips as { value, label, note } (value)}
      <MenuItem
        checked={motion.level === value}
        description={note}
        onclick={() => motion.set(value)}>{label}</MenuItem
      >
    {/each}
  </Menu>
{:else}
  <span class="picker" data-testid="motion-picker">
    <SegmentedControl {options} label={name} value={motion.level} onchange={(v) => motion.set(v)} />
  </span>
{/if}

<style>
  .picker {
    display: flex;
  }
</style>
