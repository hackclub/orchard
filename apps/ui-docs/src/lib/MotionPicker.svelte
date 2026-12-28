<script lang="ts">
  import { IconButton, Menu, MenuItem, MenuSeparator } from '@orchardlabs/ui';
  import { Activity, CircleSlash, Gauge } from 'lucide-svelte';
  import { LEVELS, motion } from './motion.svelte';

  const icons = { full: Activity, reduced: Gauge, off: CircleSlash };
  const word = $derived(LEVELS.find(({ value }) => value === motion.level)!.label.toLowerCase());
  const label = $derived(
    motion.choice === 'system' && motion.calm
      ? 'Motion: reduced to match your system'
      : `Motion: ${word}`
  );
</script>

<Menu label="Motion" placement="bottom-end">
  {#snippet trigger(attrs)}
    <IconButton {...attrs} icon={icons[motion.level]} {label} data-testid="motion-level" />
  {/snippet}
  {#each LEVELS as { value, label: name } (value)}
    <MenuItem checked={motion.choice === value} onclick={() => motion.set(value)}>{name}</MenuItem>
  {/each}
  <MenuSeparator />
  <MenuItem
    checked={motion.choice === 'system'}
    description={motion.calm ? 'Your system asks for reduced motion' : 'Full motion right now'}
    onclick={() => motion.set('system')}>Match system</MenuItem
  >
</Menu>
