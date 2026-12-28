<script lang="ts">
  import { IconButton, Popover, SegmentedControl } from '@orchardlabs/ui';
  import { Sparkles } from 'lucide-svelte';
  import { motion } from './motion.svelte';

  let { compact = false }: { compact?: boolean } = $props();

  const options = [
    { value: 'full', label: 'Full' },
    { value: 'reduced', label: 'Reduced' },
    { value: 'off', label: 'Off' }
  ];
</script>

{#snippet control(tooltip?: string)}
  <SegmentedControl
    label="Motion"
    value={motion.tier}
    {options}
    {tooltip}
    onchange={(value) => motion.choose(value)}
  />
{/snippet}

{#if compact}
  <Popover label="Motion" placement="bottom-end">
    {#snippet trigger(attrs, open)}
      <IconButton {...attrs} icon={Sparkles} label="Motion" data-open={open || undefined} />
    {/snippet}
    {#snippet children()}
      <div class="grid w-60 gap-3 p-4">
        {@render control()}
        <p class="m-0 text-callout text-muted">{motion.note}</p>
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
