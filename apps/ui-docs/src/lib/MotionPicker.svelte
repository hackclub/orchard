<script lang="ts">
  import { IconButton, Popover, SegmentedControl } from '@orchardlabs/ui';
  import { Wind } from 'lucide-svelte';
  import { motion } from './motion.svelte';

  let { compact = false }: { compact?: boolean } = $props();

  const options = [
    { value: 'full', label: 'Full' },
    { value: 'reduced', label: 'Reduced' },
    { value: 'off', label: 'Off' }
  ];
</script>

{#snippet control(tooltip?: string, grow = false)}
  <SegmentedControl
    label="Motion"
    value={motion.tier}
    {options}
    {tooltip}
    {grow}
    onchange={(value) => motion.choose(value)}
  />
{/snippet}

{#if compact}
  <Popover label="Motion" placement="bottom-end">
    {#snippet trigger(attrs, open)}
      <IconButton {...attrs} icon={Wind} label="Motion" data-open={open || undefined} />
    {/snippet}
    {#snippet children()}
      <div class="grid w-60 gap-3">
        {@render control(undefined, true)}
        {#if motion.follows}<p class="m-0 text-callout text-muted">{motion.note}</p>{/if}
      </div>
    {/snippet}
  </Popover>
{:else}
  <div class="motion">
    {#if motion.follows}<span class="follows">Set by your system</span>{/if}
    {@render control(motion.note)}
  </div>
{/if}

<style>
  .motion {
    display: flex;
    align-items: center;
    gap: var(--gap-related);
  }
  .follows {
    color: var(--material-text-muted);
    font-size: var(--text-callout);
    white-space: nowrap;
  }
</style>
