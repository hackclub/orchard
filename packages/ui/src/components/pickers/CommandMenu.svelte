<script lang="ts">
  import Icon from '../icons/Icon.svelte';
  import { Search } from '@lucide/svelte';
  import RowBones from '../content/RowBones.svelte';
  import Kbd from '../forms/Kbd.svelte';
  import type { CommandMenuProps } from './types';

  let {
    groups,
    query = $bindable(''),
    placeholder = 'Search',
    loading = false,
    empty = 'Nothing here yet',
    toggle = undefined,
    onselect = undefined,
    onclose = undefined
  }: CommandMenuProps = $props();

  const MANY = 200;
  const uid = $props.id();

  let active = $state(0);

  const visible = $derived.by(() => {
    const q = query.trim().toLowerCase();
    if (!q) return groups;
    return groups
      .map((g) => ({
        ...g,
        items: g.items.filter(
          (i) => i.label.toLowerCase().includes(q) || i.hint?.toLowerCase().includes(q)
        )
      }))
      .filter((g) => g.items.length > 0);
  });

  const flat = $derived(visible.flatMap((g) => g.items));

  $effect(() => {
    if (active >= flat.length) active = Math.max(0, flat.length - 1);
  });

  function itemId(id: string) {
    return `${uid}-${id}`;
  }

  function reveal() {
    const item = flat[active];
    if (item) document.getElementById(itemId(item.id))?.scrollIntoView({ block: 'nearest' });
  }

  function onkeydown(e: KeyboardEvent) {
    if (e.isComposing) return;
    if (e.key === 'Escape' && (query || onclose)) {
      e.preventDefault();
      if (query) query = '';
      else onclose?.();
      return;
    }
    if (flat.length === 0) return;
    if (e.key === 'ArrowDown') active = (active + 1) % flat.length;
    else if (e.key === 'ArrowUp') active = (active - 1 + flat.length) % flat.length;
    else if (e.key === 'Enter') onselect?.(flat[active].id);
    else return;
    e.preventDefault();
    reveal();
  }
</script>

<div class="command ui-command">
  <div class="search">
    <span class="search-icon" aria-hidden="true"><Icon icon={Search} size={16} /></span>
    <input
      class="field"
      type="text"
      role="combobox"
      aria-expanded="true"
      aria-controls="{uid}-list"
      aria-activedescendant={flat[active] ? itemId(flat[active].id) : undefined}
      aria-label={placeholder}
      {placeholder}
      autocomplete="off"
      spellcheck={false}
      bind:value={query}
      oninput={() => (active = 0)}
      {onkeydown}
    />
    <Kbd keys="esc" />
  </div>
  <div
    class="list"
    id="{uid}-list"
    role="listbox"
    aria-label="Results"
    data-many={flat.length >= MANY || undefined}
  >
    {#each visible as group (group.label)}
      <div class="group" role="group" aria-label={group.label}>
        <div class="group-label" aria-hidden="true">{group.label}</div>
        {#each group.items as item (item.id)}
          {@const index = flat.indexOf(item)}
          <div
            id={itemId(item.id)}
            class="item"
            class:item--active={index === active}
            role="option"
            tabindex="-1"
            aria-selected={index === active}
            onpointermove={() => (active = index)}
            onclick={() => onselect?.(item.id)}
            onkeydown={(e) => {
              if (e.key === 'Enter') onselect?.(item.id);
            }}
          >
            {#if item.icon}
              {@const Glyph = item.icon}
              <span class="item-icon" aria-hidden="true"><Icon icon={Glyph} text="body" /></span>
            {/if}
            <span class="item-label" data-label={item.label}
              ><span class="item-name">{item.label}</span></span
            >
            {#if item.hint}<span class="item-hint">{item.hint}</span>{/if}
            {#if item.shortcut}<span class="item-keys"><Kbd keys={item.shortcut} /></span>{/if}
          </div>
        {/each}
      </div>
    {:else}
      {#if loading}
        <RowBones icon />
      {:else}
        <p class="empty">
          {#if query.trim()}No results for “{query.trim()}”{:else}{empty}{/if}
        </p>
      {/if}
    {/each}
  </div>
  <div class="foot">
    <span class="hint"><Kbd keys={['↑', '↓']} /><span class="hint-text">Move</span></span>
    <span class="hint"><Kbd keys="↵" /><span class="hint-text">Open</span></span>
    {#if toggle}
      <span class="hint hint--end"><Kbd keys={toggle} /><span class="hint-text">Toggle</span></span>
    {/if}
  </div>
</div>

<style>
  .command {
    display: flex;
    flex-direction: column;
    width: 100%;
    max-width: 40rem;
    border: 0;
    border-radius: calc(var(--radius-panel) * var(--corner-scale));
    corner-shape: var(--corner);
    background: var(--material-glass-bg);
    backdrop-filter: var(--material-glass-filter);
    box-shadow: var(--shadow-overlay);
    color: var(--text-default);
    overflow: hidden;
  }
  .search {
    display: flex;
    align-items: center;
    gap: var(--space-3);
    flex-shrink: 0;
    height: calc(var(--space-12) + var(--space-1));
    padding: 0 var(--space-4);
    border-bottom: 1px solid var(--border-default);
  }
  .search-icon {
    display: flex;
    flex-shrink: 0;
    color: var(--material-regular-text-muted);
  }
  .field {
    flex: 1;
    min-width: 0;
    height: 100%;
    border: none;
    background: transparent;
    color: var(--text-default);
    font: inherit;
    font-variation-settings: 'ROND' var(--rond);
    font-size: var(--text-headline);
    outline: none;
  }
  .field:focus {
    outline: var(--focus-ring-width) solid transparent;
    outline-offset: -2px;
  }
  .field::placeholder {
    color: var(--material-regular-text-muted);
  }
  .list {
    max-height: 22rem;
    padding: var(--float-pad);
    overflow-y: auto;
    overscroll-behavior: contain;
  }
  .group + .group {
    margin-top: var(--space-2);
  }
  .group-label {
    padding: var(--space-2) var(--space-2) var(--control-pad-sm);
    color: var(--material-regular-text-muted);
    font-size: var(--text-caption);
    line-height: var(--lh-caption);
    font-weight: var(--weight-medium);
    text-box: trim-both cap alphabetic;
  }
  .item {
    display: flex;
    align-items: center;
    gap: var(--space-3);
    min-height: var(--control-lg);
    padding: 0 var(--space-3);
    border-radius: var(--float-item-r);
    corner-shape: var(--corner-capsule);
    cursor: pointer;
    user-select: none;
  }
  .list[data-many] .item {
    content-visibility: auto;
    contain-intrinsic-block-size: auto var(--control-lg);
  }
  .item:active {
    background: var(--float-press);
  }
  .item--active {
    box-shadow: var(--mark-edge);
  }
  .item--active:not(:active) {
    background: var(--float-hover);
  }
  .item-icon {
    display: flex;
    flex-shrink: 0;
    color: var(--material-regular-text-muted);
  }
  .item--active .item-icon {
    color: var(--text-default);
  }
  .item--active .item-label {
    font-weight: var(--weight-semibold);
  }
  .item-name,
  .item-hint {
    display: block;
    min-width: 0;
    overflow-x: clip;
    text-overflow: ellipsis;
    white-space: nowrap;
    text-box: trim-both cap alphabetic;
    padding-block: 0.3em;
    margin-block: -0.3em;
  }
  .item-label {
    display: grid;
    grid-template-columns: minmax(0, auto);
    flex-shrink: 0;
    min-width: 0;
    max-width: 60%;
    font-size: var(--text-body);
  }
  .item-name,
  .item-label::after {
    grid-area: 1 / 1;
  }
  .item-label::after {
    content: attr(data-label);
    height: 0;
    overflow: hidden;
    visibility: hidden;
    font-weight: var(--weight-semibold);
    white-space: nowrap;
  }
  .item-hint {
    flex: 1;
    color: var(--material-regular-text-muted);
    font-size: var(--text-callout);
  }
  .item-keys {
    display: flex;
    flex-shrink: 0;
    margin-left: auto;
  }
  .empty {
    display: grid;
    justify-items: center;
    padding: var(--space-8) var(--space-4);
    color: var(--material-regular-text-muted);
    font-size: var(--text-callout);
    text-align: center;
    overflow-wrap: anywhere;
  }
  .command {
    container-type: inline-size;
  }
  .foot {
    display: flex;
    align-items: center;
    gap: var(--space-4);
    flex-shrink: 0;
    padding: var(--control-pad-sm) var(--space-4);
    border-top: 1px solid var(--border-default);
  }
  .hint {
    display: inline-flex;
    align-items: center;
    gap: var(--gap-control-sm);
  }
  .hint--end {
    margin-left: auto;
  }
  @container (width < 20rem) {
    .hint--end,
    .item-hint {
      display: none;
    }
  }
  .hint-text {
    color: var(--material-regular-text-muted);
    font-size: var(--text-caption);
    text-box: trim-both cap alphabetic;
  }
  @media (pointer: coarse) {
    .field {
      font-size: var(--text-touch);
    }
  }
</style>
