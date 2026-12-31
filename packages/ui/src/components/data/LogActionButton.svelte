<script lang="ts">
  import { ChevronDown } from '@lucide/svelte';
  import Button from '../forms/Button.svelte';
  import IconButton from '../forms/IconButton.svelte';
  import SelectTrigger from '../forms/SelectTrigger.svelte';
  import Menu from '../overlays/Menu.svelte';
  import MenuItem from '../overlays/MenuItem.svelte';
  import CopyButton from './CopyButton.svelte';
  import ToggleButton from './ToggleButton.svelte';
  import type { LogAction } from './types';

  let { action }: { action: LogAction } = $props();
</script>

{#if action.items}
  <Menu placement="bottom-end" label={action.label}>
    {#snippet trigger(attrs, open)}
      {#if action.value !== undefined}
        <SelectTrigger
          {...attrs}
          {open}
          size="sm"
          mono
          class="log-value"
          disabled={action.disabled}
          aria-label="{action.label}: {action.value}"
          value={action.value}
        />
      {:else if action.named}
        <Button {...attrs} size="sm" icon={action.icon} disabled={action.disabled}
          >{action.label}</Button
        >
      {:else}
        <IconButton
          {...attrs}
          size="sm"
          icon={action.icon ?? ChevronDown}
          label={action.label}
          disabled={action.disabled}
        />
      {/if}
    {/snippet}
    {#each action.items as item (item.label)}
      <MenuItem
        icon={item.icon}
        checked={item.checked}
        disabled={item.disabled}
        onclick={item.onclick}>{item.label}</MenuItem
      >
    {/each}
  </Menu>
{:else if action.copy}
  <CopyButton label={action.label} disabled={action.disabled} text={action.copy} />
{:else if action.pressed !== undefined}
  <ToggleButton
    icon={action.icon ?? ChevronDown}
    label={action.label}
    pressed={action.pressed}
    disabled={action.disabled}
    onclick={() => action.onclick?.()}
  />
{:else if action.named}
  <Button
    size="sm"
    icon={action.icon}
    loading={action.loading}
    disabled={action.disabled}
    onclick={() => action.onclick?.()}>{action.label}</Button
  >
{:else}
  <IconButton
    size="sm"
    icon={action.icon ?? ChevronDown}
    label={action.label}
    loading={action.loading}
    disabled={action.disabled}
    onclick={() => action.onclick?.()}
  />
{/if}
