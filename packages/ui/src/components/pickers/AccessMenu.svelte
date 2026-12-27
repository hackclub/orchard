<script lang="ts">
  import '../overlays/overlays.css';
  import { tick } from 'svelte';
  import { ChevronDown, Search } from 'lucide-svelte';
  import Spinner from '../content/Spinner.svelte';
  import Button from '../forms/Button.svelte';
  import Input from '../forms/Input.svelte';
  import Menu from '../overlays/Menu.svelte';
  import MenuItem from '../overlays/MenuItem.svelte';
  import type { AccessItem, AccessMenuProps } from './types';

  const SEARCH_FROM = 8;

  let {
    items,
    label,
    summary,
    open = $bindable(false),
    placement = 'bottom-start',
    size = 'sm',
    loading = false,
    disabled = false,
    search = undefined,
    searchPlaceholder = 'Search',
    empty = 'No access',
    revokeLabel = 'Revoke',
    revoking = null,
    onopen = undefined,
    onrevoke = undefined
  }: AccessMenuProps = $props();

  let list = $state<HTMLElement>();
  let query = $state('');
  let last = 0;

  const typed = $derived(query.trim());
  const searchable = $derived(search ?? items.length >= SEARCH_FROM);
  const shown = $derived(
    searchable && typed
      ? items.filter(({ name }) => name.toLowerCase().includes(typed.toLowerCase()))
      : items
  );

  $effect(() => {
    if (!open) query = '';
  });

  $effect.pre(() => {
    void shown;
    if (!open || !list?.contains(document.activeElement)) return;
    const focused = document.activeElement as HTMLElement;
    tick().then(() => {
      if (focused.isConnected || !open) return;
      const rows = [...(list?.querySelectorAll<HTMLElement>('.row') ?? [])];
      const row = rows[Math.min(last, rows.length - 1)];
      const next =
        row?.querySelector<HTMLElement>('.revoke') ?? list?.closest<HTMLElement>('.ui-menu');
      next?.focus();
    });
  });

  function revoke(item: AccessItem, at: number) {
    if (revoking) return;
    last = at;
    onrevoke?.(item);
  }

  function onsearchkey(e: KeyboardEvent) {
    if (e.key === 'ArrowDown') {
      e.preventDefault();
      list?.querySelector<HTMLElement>('[role="menuitem"]')?.focus();
    } else if (e.key === 'Escape' && query) {
      e.preventDefault();
      e.stopPropagation();
      query = '';
    }
  }
</script>

<Menu bind:open {placement} {label} class="ui-access">
  {#snippet trigger(props, isOpen)}
    <Button
      {...props}
      variant="ghost"
      {size}
      {disabled}
      iconRight={ChevronDown}
      aria-expanded={isOpen}
    >
      {summary}
    </Button>
  {/snippet}
  {#snippet children()}
    {#if searchable && !loading}
      <div class="search">
        <Input
          bind:value={query}
          icon={Search}
          size="sm"
          placeholder={searchPlaceholder}
          aria-label={searchPlaceholder}
          autocomplete="off"
          spellcheck="false"
          onkeydown={onsearchkey}
        />
      </div>
    {/if}
    <div class="list" bind:this={list} role="none">
      {#if loading}
        <p class="ui-dropdown-note" role="presentation"><Spinner size={14} /> Loading</p>
      {:else}
        {#each shown as item, i (item.id)}
          {#snippet role()}<span class="role">{item.role}</span>{/snippet}
          <div class="row" role="none">
            <MenuItem
              href={item.href}
              tooltip={item.name}
              trailing={item.role ? role : undefined}
              onclick={() => onopen?.(item)}>{item.name}</MenuItem
            >
            {#if onrevoke}
              <button
                type="button"
                class="ui-menu-item revoke"
                role="menuitem"
                tabindex="-1"
                aria-label="{revokeLabel} {item.name}"
                aria-busy={revoking === item.id || undefined}
                data-off={(revoking && revoking !== item.id) || undefined}
                onclick={() => revoke(item, i)}
              >
                <span class="word" class:word--busy={revoking === item.id}>{revokeLabel}</span>
                {#if revoking === item.id}<span class="busy"><Spinner size={14} /></span>{/if}
              </button>
            {/if}
          </div>
        {:else}
          <p class="ui-dropdown-note" role="presentation">
            {#if typed}Nothing found for “{typed}”{:else}{empty}{/if}
          </p>
        {/each}
      {/if}
    </div>
  {/snippet}
</Menu>

<style>
  :global(.ui-menu.ui-access) {
    width: 20rem;
  }
  .search {
    flex-shrink: 0;
    padding: 0.125rem 0.125rem var(--float-pad);
  }
  .list {
    display: flex;
    flex-direction: column;
    min-width: 0;
  }
  .row {
    display: flex;
    gap: 0.25rem;
    min-width: 0;
  }
  .row > :global(.ui-menu-item:first-child) {
    flex: 1;
    min-width: 0;
  }
  .role {
    color: var(--text-muted);
    font-size: var(--text-callout);
  }
  .revoke {
    position: relative;
    flex-shrink: 0;
    justify-content: center;
    width: auto;
    color: var(--text-muted);
    font-size: var(--text-callout);
  }
  .revoke:hover,
  .revoke:focus {
    color: var(--red-9);
    background: color-mix(in oklab, var(--red-7) 12%, transparent);
  }
  .revoke[data-off] {
    opacity: 0.4;
  }
  .word--busy {
    visibility: hidden;
  }
  .busy {
    position: absolute;
    inset: 0;
    display: grid;
    place-items: center;
  }
  @media (pointer: coarse) {
    .row > :global(.ui-menu-item) {
      min-height: 2.75rem;
    }
  }
</style>
