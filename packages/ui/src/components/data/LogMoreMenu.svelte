<script lang="ts">
  import { Check, Copy, Ellipsis, X } from 'lucide-svelte';
  import IconButton from '../forms/IconButton.svelte';
  import Menu from '../overlays/Menu.svelte';
  import MenuItem from '../overlays/MenuItem.svelte';
  import MenuLabel from '../overlays/MenuLabel.svelte';
  import MenuSeparator from '../overlays/MenuSeparator.svelte';
  import { copyText } from './clipboard';
  import type { LogAction } from './types';

  let { actions }: { actions: readonly LogAction[] } = $props();

  let open = $state(false);
  let copied = $state<{ id: string; done: boolean } | null>(null);

  const plain = $derived(actions.filter((action) => !action.items));
  const groups = $derived(actions.filter((action) => action.items));

  $effect(() => {
    if (!open) copied = null;
  });

  $effect(() => {
    if (!copied) return;
    const timer = setTimeout(() => (copied = null), copied.done ? 1500 : 4000);
    return () => clearTimeout(timer);
  });

  async function copy(action: LogAction) {
    copied = { id: action.id, done: await copyText(action.copy!()) };
  }
</script>

<Menu bind:open placement="bottom-end" label="More">
  {#snippet trigger(attrs)}
    <IconButton {...attrs} size="sm" icon={Ellipsis} label="More" />
  {/snippet}
  {#each groups as action, i (action.id)}
    {#if i}<MenuSeparator />{/if}
    <MenuLabel>{action.label}</MenuLabel>
    {#each action.items ?? [] as item (item.label)}
      <MenuItem
        icon={item.icon}
        checked={item.checked}
        disabled={item.disabled || action.disabled}
        onclick={item.onclick}>{item.label}</MenuItem
      >
    {/each}
  {/each}
  {#if groups.length && plain.length}<MenuSeparator />{/if}
  {#each plain as action (action.id)}
    {#if action.copy}
      {@const result = copied?.id === action.id ? copied : null}
      <MenuItem
        keepOpen
        icon={result ? (result.done ? Check : X) : Copy}
        disabled={action.disabled}
        onclick={() => copy(action)}
        >{result ? (result.done ? 'Copied' : 'Copy failed') : action.label}</MenuItem
      >
    {:else}
      <MenuItem
        icon={action.icon}
        checked={action.pressed}
        disabled={action.disabled || action.loading}
        onclick={() => action.onclick?.()}>{action.label}</MenuItem
      >
    {/if}
  {/each}
</Menu>
