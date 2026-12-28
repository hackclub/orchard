<script lang="ts">
  import '../overlays/overlays.css';
  import { tick, untrack } from 'svelte';
  import { ChevronDown, Search } from 'lucide-svelte';
  import Spinner from '../content/Spinner.svelte';
  import Button from '../forms/Button.svelte';
  import Input from '../forms/Input.svelte';
  import Menu from '../overlays/Menu.svelte';
  import MenuItem from '../overlays/MenuItem.svelte';
  import { collapse } from '../forms/internal/swap';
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
  let field = $state<HTMLInputElement | null>(null);
  let held = $state(false);
  let seen: string[] = [];

  let filtering = false;

  const instant = () => filtering;
  const isOpen = $derived(open);
  const typed = $derived(query.trim());
  const searchable = $derived(held || (search ?? items.length >= SEARCH_FROM));
  const shown = $derived(
    searchable && typed
      ? items.filter(({ name }) => name.toLowerCase().includes(typed.toLowerCase()))
      : items
  );

  $effect.pre(() => {
    void typed;
    filtering = true;
    tick().then(() => (filtering = false));
  });

  $effect.pre(() => {
    if (!isOpen) return;
    untrack(() => {
      query = '';
      held = false;
    });
  });

  $effect(() => {
    if (isOpen && searchable && !loading) held = true;
  });

  function rowOf(id: string | undefined) {
    return [...(list?.querySelectorAll<HTMLElement>('.row') ?? [])].find(
      (row) => row.dataset.id === id
    );
  }

  $effect.pre(() => {
    const ids = shown.map(({ id }) => id);
    const before = seen;
    seen = ids;
    if (!open || !list?.contains(document.activeElement)) return;
    const gone = document.activeElement?.closest<HTMLElement>('.row')?.dataset.id;
    if (gone === undefined || ids.includes(gone)) return;
    const at = before.indexOf(gone);
    const near = [...before.slice(at + 1), ...before.slice(0, at).reverse()].find((id) =>
      ids.includes(id)
    );
    const control = document.activeElement?.matches('.revoke') ? '.revoke' : '[role="menuitem"]';
    const next =
      rowOf(near)?.querySelector<HTMLElement>(control) ??
      field ??
      list.closest<HTMLElement>('.ui-menu');
    next?.focus();
  });

  const removed = (target: EventTarget) => target instanceof Element && !target.isConnected;

  function revoke(item: AccessItem) {
    if (!revoking) onrevoke?.(item);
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

<Menu bind:open {placement} {label} inside={removed} class="ui-access ui-access--{size}">
  {#snippet trigger(props, expanded)}
    <Button
      {...props}
      variant="ghost"
      {size}
      {disabled}
      iconRight={ChevronDown}
      aria-expanded={expanded}
    >
      {summary}
    </Button>
  {/snippet}
  {#snippet children()}
    {#if searchable && (held || !loading)}
      <div class="search">
        <Input
          bind:element={field}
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
        <p class="ui-dropdown-note" role="presentation"><Spinner size={16} /> Loading</p>
      {:else}
        {#each shown as item (item.id)}
          {#snippet role()}<span class="role">{item.role}</span>{/snippet}
          <div
            class="row"
            role="none"
            data-id={item.id}
            in:collapse={instant}
            out:collapse={instant}
          >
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
                onclick={() => revoke(item)}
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
    --access-radius: var(--radius-control);
    --float-pad: var(--space-1);
    --float-r: calc(var(--access-radius) * var(--corner-scale));
    --float-item-r: calc(
      max(var(--radius-floor), var(--access-radius) - var(--float-pad)) * var(--corner-scale)
    );
    width: min(20rem, calc(100vw - var(--space-4)));
  }
  :global(.ui-menu.ui-access--sm) {
    --access-radius: var(--radius-control-sm);
  }
  .search {
    flex-shrink: 0;
    padding-bottom: var(--space-1);
  }
  .search :global(.control) {
    border-radius: var(--float-item-r);
    outline-offset: calc(var(--focus-ring-width) * -1);
  }
  .list {
    display: flex;
    flex-direction: column;
    min-width: 0;
  }
  .row {
    display: flex;
    gap: var(--space-1);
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
    transition: opacity var(--fade-color) var(--curve-out);
  }
  .revoke:focus {
    color: var(--material-soft-error);
    background: color-mix(in oklab, var(--red-7) 12%, transparent);
  }
  @media (hover: hover) and (pointer: fine) {
    .revoke:hover {
      color: var(--material-soft-error);
      background: color-mix(in oklab, var(--red-7) 12%, transparent);
    }
  }
  .revoke[data-off] {
    color: var(--text-faint);
  }
  .word {
    transition: opacity var(--fade-color) var(--curve-out);
  }
  .word--busy {
    opacity: 0;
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
