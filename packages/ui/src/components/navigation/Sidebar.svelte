<script lang="ts">
  import Icon from '../icons/Icon.svelte';
  import { ChevronsUpDown, PanelLeft, Search } from '@lucide/svelte';
  import { getContext } from 'svelte';
  import { on } from 'svelte/events';
  import { arrive, depart, group, indicator, press, reflow, resize } from '../../motion/index';
  import type { SidebarItem, SidebarProps, StatusMeta } from '../../contracts';
  import { shortcutCaps } from '../overlays/keys';
  import Keys from '../overlays/Keys.svelte';
  import Menu from '../overlays/Menu.svelte';
  import AppIcon from '../shell/AppIcon.svelte';
  import RemoteImg from '../shell/RemoteImg.svelte';
  import { edges } from './edges.svelte';
  import { hint, isTruncated } from './hint';
  import { initial } from './initial';
  import { nextIndex, uniqueKeys } from './keys';
  import NavItem from './NavItem.svelte';
  import StatusMark from './StatusMark.svelte';
  import Turn from './Turn.svelte';

  let {
    org,
    user,
    sections = [],
    onSearch,
    searchShortcut,
    liquid = false,
    variant = 'panel',
    collapsed: folded = $bindable(false),
    onToggle,
    orgMenu,
    userMenu,
    userAvatar,
    userBadge = 0,
    children,
    label = 'Main',
    class: className
  }: SidebarProps = $props();

  const inSheet = getContext<(() => boolean) | undefined>('ui-frame-sheet');
  const sheet = $derived(inSheet?.() ?? false);
  const collapsed = $derived(folded && !sheet);
  const foldable = $derived(variant !== 'drawer' && !sheet);

  const id = $props.id();
  let list: HTMLElement;
  let width = $state(0);
  let current = $state<HTMLElement>();

  const menuWidth = $derived(collapsed || !width ? undefined : width - 16);
  const person = $derived(user?.name || (user?.handle ? `@${user.handle}` : ''));
  const foldLabel = $derived(collapsed ? 'Expand sidebar' : 'Collapse sidebar');

  function toggle() {
    if (onToggle) onToggle();
    else folded = !folded;
  }

  function move(event: KeyboardEvent) {
    if (event.metaKey || event.ctrlKey || event.altKey || event.shiftKey) return;
    const items = [...list.querySelectorAll<HTMLElement>('a[href], button:not([disabled])')];
    const at = items.indexOf(document.activeElement as HTMLElement);
    if (at < 0) return;
    const next = nextIndex(event.key, at, items.length, 'vertical');
    if (next === null) return;
    event.preventDefault();
    items[next].focus();
  }

  const roving = (node: HTMLElement) => on(node, 'keydown', move);

  function find(node: HTMLElement) {
    const look = () => {
      current = node.querySelector<HTMLElement>('[aria-current]') ?? undefined;
    };
    const changes = new MutationObserver(look);
    changes.observe(node, { childList: true, subtree: true, attributeFilter: ['aria-current'] });
    look();
    return () => changes.disconnect();
  }

  const hintFor = (text: string, open: boolean) => (el: HTMLElement) => {
    if (open) return null;
    const clipped = el.querySelector<HTMLElement>('[data-allow-clip]');
    return collapsed || (clipped && isTruncated(clipped)) ? text : null;
  };

  const come = (node: HTMLElement) => (collapsed ? { duration: 0 } : arrive(node));
  const go = (node: HTMLElement) => (collapsed ? { duration: 0 } : depart(node));

  const tipOf = (item: SidebarItem) =>
    collapsed
      ? [item.label, item.count, item.status?.label].filter((part) => part !== undefined).join(', ')
      : undefined;
</script>

{#snippet word(status?: StatusMeta)}
  {#if status}<span class="word" in:come out:go><Turn value={status.label} /></span>{/if}
{/snippet}

{#snippet orgFace()}
  <span class="avatar avatar--org" data-tile>
    {#if org.avatar}<RemoteImg src={org.avatar} eager />{:else}{initial(org.name)}{/if}
  </span>
  <span class="words">
    <span class="name" data-allow-clip>{org.name}</span>
    {#if org.plan}<span class="plan" data-allow-clip>{org.plan}</span>{/if}
  </span>
  {#if orgMenu}<span class="chev"><Icon icon={ChevronsUpDown} size={14} /></span>{/if}
{/snippet}

{#snippet userFace()}
  <span class="person">
    <span class="avatar">
      {#if userAvatar}{@render userAvatar()}{:else if user?.avatar}<RemoteImg
          src={user.avatar}
          eager
        />{:else}{initial(user?.name || user?.handle || '')}{/if}
    </span>
    {#if userBadge > 0}<span class="pip" in:arrive out:depart
        ><Turn value={userBadge > 99 ? '99+' : userBadge} pace={1000} /></span
      >{/if}
  </span>
  <span class="words"><span class="handle" data-allow-clip>{person}</span></span>
{/snippet}

<nav
  class={['bar', className]}
  class:bar--collapsed={collapsed}
  class:bar--drawer={variant === 'drawer'}
  aria-label={label}
  data-material={variant === 'drawer' || sheet ? 'thick' : 'chrome'}
  bind:clientWidth={width}
>
  <div class="top">
    {#if orgMenu}
      <Menu placement="bottom-start" size="lg" width={menuWidth} label={org.name}>
        {#snippet trigger(attrs, open)}
          <button
            type="button"
            class="head"
            {...attrs}
            {@attach press('tint')}
            {@attach hint(hintFor(org.name, open), 'right')}>{@render orgFace()}</button
          >
        {/snippet}
        {@render orgMenu()}
      </Menu>
    {:else}
      <div class="head" {@attach hint(hintFor(org.name, false), 'right')}>{@render orgFace()}</div>
    {/if}
  </div>

  {#if onSearch}
    <button
      type="button"
      class="search"
      onclick={onSearch}
      {@attach press('tint')}
      {@attach hint(() => (collapsed ? 'Search' : null), 'right')}
    >
      <span class="glass"><Icon icon={Search} size={14} /></span>
      <span class="words" data-allow-clip>Search</span>
      {#if searchShortcut}
        <span class="caps" aria-hidden="true"><Keys keys={shortcutCaps(searchShortcut)} /></span>
      {/if}
    </button>
  {/if}

  <div
    class="list"
    class:list--marked={!!current}
    bind:this={list}
    {@attach roving}
    {@attach find}
    {@attach edges('y', () => sections)}
    {@attach group('plate', { rows: '.item' })}
  >
    <span
      class="plate"
      aria-hidden="true"
      {@attach indicator(() => current, { stick: true, stretch: liquid ? 0.2 : 0 })}
    ></span>
    {#if children}
      {@render children()}
    {:else}
      {#each sections as section, s (s)}
        {@const keys = uniqueKeys(section.items.map((item) => item.href))}
        {#if section.label}<p class="heading" id="{id}-{s}">
            <span data-allow-clip>{section.label}</span>
          </p>{/if}
        <ul
          class="items"
          aria-labelledby={section.label ? `${id}-${s}` : undefined}
          {@attach reflow()}
          {@attach resize()}
        >
          {#each section.items as item, i (keys[i])}
            <li in:arrive out:depart>
              {#if section.tiles}
                <NavItem
                  href={item.href}
                  label={item.label}
                  active={item.active}
                  count={item.count}
                  tooltip={tipOf(item)}
                  {collapsed}
                  {liquid}
                  data-on-pill={item.active ? '' : undefined}
                >
                  {#snippet leading()}
                    <span class="tile">
                      <AppIcon name={item.label} kind={item.kind} icon={item.image} size="sm" />
                      {#if item.status}<span class="state" aria-hidden="true"
                          ><StatusMark meta={{ ...item.status, label: '' }} dot /></span
                        >{/if}
                    </span>
                  {/snippet}
                  {#snippet trailing()}{@render word(item.status)}{/snippet}
                </NavItem>
              {:else}
                <NavItem
                  href={item.href}
                  label={item.label}
                  icon={item.icon}
                  active={item.active}
                  count={item.count}
                  tooltip={tipOf(item)}
                  {collapsed}
                  {liquid}
                  data-on-pill={item.active ? '' : undefined}
                >
                  {#snippet trailing()}
                    {@render word(item.status)}
                    {#if item.status}
                      <span class="trail" in:come out:go
                        ><StatusMark meta={item.status} dot onMaterial /></span
                      >
                      <span class="state state--rail" aria-hidden="true"
                        ><StatusMark meta={{ ...item.status, label: '' }} dot /></span
                      >
                    {/if}
                  {/snippet}
                </NavItem>
              {/if}
            </li>
          {/each}
        </ul>
      {/each}
    {/if}
  </div>

  {#if userMenu || person || foldable}<div
      class="foot"
      class:foot--alone={!userMenu && !person}
      class:foot--plain={!foldable}
      {@attach group('plate', { rows: 'button.me, .fold' })}
    >
      {#if userMenu}
        <div class="mine">
          <Menu placement="top-start" size="lg" width={menuWidth} label={person || 'Account'}>
            {#snippet trigger(attrs, open)}
              <button
                type="button"
                class="me"
                {...attrs}
                {@attach hint(hintFor(person, open), 'right')}>{@render userFace()}</button
              >
            {/snippet}
            {@render userMenu()}
          </Menu>
        </div>
      {:else if person}
        <div class="me" {@attach hint(hintFor(person, false), 'right')}>
          {@render userFace()}
        </div>
      {/if}
      {#if foldable}
        <button
          type="button"
          class="fold"
          aria-label={foldLabel}
          aria-expanded={!collapsed}
          onclick={toggle}
          {@attach hint(() => foldLabel, 'right')}
        >
          <Icon icon={PanelLeft} size={16} />
        </button>
      {/if}
    </div>{/if}
</nav>

<style>
  .bar {
    --cell: calc(var(--nav-width-collapsed) - var(--nav-pad) * 2);
    --row: var(--nav-row-h, var(--row-menu));
    --glide: calc(var(--spring-glide-duration) * var(--motion-move)) var(--spring-glide);
    --nav-radius: var(--radius-row);
    --face: 1.5rem;
    --head: calc(var(--control-lg) + var(--space-1));
    --lead: calc((var(--cell) - var(--face)) / 2);
    --tint:
      background-color var(--fade-color) var(--curve-out), color var(--fade-color) var(--curve-out);
    --dim: var(--neutral-8);
    --depth:
      0 1px 2px color-mix(in oklab, var(--neutral-10) 5%, transparent),
      0 16px 40px -16px color-mix(in oklab, var(--neutral-10) 20%, transparent);
    display: flex;
    flex-direction: column;
    gap: var(--float-item-gap);
    box-sizing: border-box;
    width: var(--sidebar-w, var(--nav-width));
    max-width: 100%;
    height: 100%;
    min-height: 0;
    padding: 0 var(--nav-pad) var(--nav-pad);
    border: 0;
    border-radius: var(--sidebar-radius, calc(var(--radius-panel) * var(--corner-scale)));
    corner-shape: var(--corner);
    box-shadow:
      inset var(--sidebar-edge, 0 0 0 0) var(--material-border),
      var(--sidebar-shadow, var(--depth));
    font-variation-settings: 'ROND' var(--rond);
    overflow: hidden;
    transition: width var(--glide);
  }
  .bar--drawer {
    --nav-radius: var(--radius-row);
    --sidebar-shadow: 0 0 #0000;
    border-radius: var(--sidebar-radius, calc(var(--radius-sheet) * var(--corner-scale)));
  }
  .bar--collapsed {
    width: var(--sidebar-rail-w, var(--nav-width-collapsed));
  }
  :global(html.contrast-high) .bar {
    --dim: var(--material-text-muted);
  }
  @media (forced-colors: active) {
    .bar {
      border: 1px solid;
    }
  }
  .bar :global(:focus-visible) {
    outline: var(--focus-ring-width) solid var(--focus-ring-color);
    outline-offset: -2px;
  }

  .top {
    position: relative;
    display: flex;
    flex-shrink: 0;
    align-items: center;
    box-sizing: border-box;
    height: calc(var(--sidebar-bar, var(--head)) + var(--sidebar-top, var(--nav-pad)));
    margin-inline: calc(var(--nav-pad) * -1);
    padding: var(--sidebar-top, var(--nav-pad)) var(--nav-pad) 0;
  }
  :global(dialog) .bar--drawer .top {
    height: calc(
      var(--sidebar-bar, var(--head)) + max(var(--sidebar-top, var(--nav-pad)), var(--nav-pad))
    );
    padding-top: max(var(--sidebar-top, var(--nav-pad)), var(--nav-pad));
  }
  .top::after {
    content: '';
    position: absolute;
    inset: auto 0 0;
    height: 1px;
    background: var(--material-border);
    opacity: var(--sidebar-line, 0);
    transition: opacity var(--fade-in) var(--curve-out);
    pointer-events: none;
  }
  .bar:has(> .list:global([data-more-start])) .top::after {
    opacity: 1;
  }

  .head,
  .me,
  .search {
    display: flex;
    flex-shrink: 0;
    align-items: center;
    box-sizing: border-box;
    width: 100%;
    margin: 0;
    border: none;
    border-radius: var(--nav-radius);
    corner-shape: var(--corner-capsule);
    background: none;
    color: inherit;
    font: inherit;
    text-align: start;
  }
  .head {
    border-radius: calc((var(--radius-panel) - var(--nav-pad)) * var(--corner-scale));
    corner-shape: var(--corner);
    gap: var(--space-3);
    height: var(--head);
    padding: 0 var(--space-2) 0 var(--lead);
  }
  .search {
    --glass: 0.875rem;
    gap: var(--gap-control);
    height: var(--control-sm);
    border-radius: var(--radius-pill);
    padding: 0 var(--gap-control-sm) 0 var(--control-pad-sm);
    background: var(--float-hover);
    color: var(--material-text-muted);
    font-size: var(--text-callout);
  }
  .glass {
    display: grid;
    flex-shrink: 0;
    place-items: center;
    width: var(--glass);
    height: var(--glass);
  }
  .me {
    flex: 1;
    gap: var(--space-3);
    min-width: 0;
    height: var(--control-lg);
    padding: 0 var(--lead);
    font-size: var(--text-callout);
  }
  button.head,
  button.me,
  button.search,
  .fold {
    cursor: pointer;
  }
  .head {
    transition:
      padding var(--glide),
      var(--tint);
  }
  .search {
    transition:
      height var(--glide),
      padding var(--glide),
      var(--tint);
  }
  .me {
    transition:
      height var(--glide),
      var(--tint);
  }
  @media (hover: hover) and (pointer: fine) {
    button.head:hover {
      background: var(--float-hover);
    }
    button.search:hover {
      background: var(--float-press);
      color: var(--material-text);
    }
    .fold:hover {
      color: var(--material-text);
    }
  }
  @media not ((hover: hover) and (pointer: fine)) {
    :is(button.me, .fold):active {
      background: var(--float-press);
    }
  }
  button.head[aria-expanded='true'],
  button.me[aria-expanded='true'] {
    background: var(--float-hover);
  }

  button.search:focus-visible {
    background: var(--float-press);
    color: var(--material-text);
  }

  .avatar {
    display: grid;
    flex-shrink: 0;
    place-items: center;
    width: var(--face);
    height: var(--face);
    overflow: hidden;
    border-radius: var(--radius-mark);
    corner-shape: var(--corner-capsule);
    background: var(--neutral-solid);
    color: var(--on-solid);
    font-size: var(--text-caption);
    font-weight: var(--weight-semibold);
  }
  .avatar--org {
    width: var(--control-md);
    height: var(--control-md);
    border-radius: calc(var(--radius-tile) * var(--corner-scale));
    mask: var(--squircle);
    corner-shape: var(--corner);
    background: var(--accent-solid);
    color: var(--on-solid);
    font-size: var(--text-headline);
  }
  .avatar > :global(*) {
    width: 100%;
    height: 100%;
    object-fit: cover;
  }
  .person {
    position: relative;
    display: inline-flex;
    flex-shrink: 0;
  }
  .pip {
    position: absolute;
    top: calc(var(--space-1) * -1);
    right: calc(var(--gap-control-sm) * -1);
    display: grid;
    place-items: center;
    min-width: 1rem;
    height: 1rem;
    box-sizing: border-box;
    padding: 0 var(--space-1);
    border-radius: var(--radius-mark);
    corner-shape: var(--corner-capsule);
    background: var(--accent-solid);
    box-shadow: 0 0 0 1.5px var(--bg-sunken);
    color: var(--on-solid);
    font-size: var(--text-micro);
    font-weight: var(--weight-medium);
    font-variant-numeric: tabular-nums;
    line-height: 1;
  }
  .caps {
    --kbd-r: calc(var(--space-5) / 2);
    --kbd-pad: calc(var(--space-1) * 1.5);
    display: flex;
    flex-shrink: 0;
  }
  .words {
    display: flex;
    flex: 1;
    flex-direction: column;
    min-width: 0;
  }
  .name,
  .plan,
  .handle,
  .search .words {
    overflow-x: clip;
    text-overflow: ellipsis;
    white-space: nowrap;
  }
  .name {
    font-size: var(--text-body);
    font-weight: var(--weight-semibold);
    line-height: var(--lh-callout);
  }
  .plan {
    color: var(--dim);
    font-size: var(--text-caption);
    line-height: var(--lh-caption);
  }
  .head:active .plan {
    color: var(--material-text);
  }
  .handle {
    font-feature-settings: var(--font-features-ident);
    --rond: var(--rond-ident);
  }
  .chev {
    display: flex;
    flex-shrink: 0;
    color: var(--dim);
  }

  .list {
    --nav-row-w: 100%;
    --nav-row-lead: var(--lead);
    position: relative;
    display: flex;
    flex: 1;
    flex-direction: column;
    gap: var(--space-1);
    min-height: 0;
    margin-inline: calc(var(--nav-pad) * -1);
    padding-inline: var(--nav-pad);
    overflow-x: hidden;
    overflow-y: auto;
    scrollbar-width: none;
    --nav-wash: none;
  }
  .list--marked {
    --nav-mark: none;
    --nav-mark-shadow: none;
  }
  .list:global([data-more-end]) {
    mask-image: linear-gradient(to top, transparent, black var(--space-4));
  }
  .list:global([data-more-start]) {
    mask-image: linear-gradient(to bottom, transparent, black var(--space-4));
  }
  .list:global([data-more-start][data-more-end]) {
    mask-image: linear-gradient(
      to bottom,
      transparent,
      black var(--space-4),
      black calc(100% - var(--space-4)),
      transparent
    );
  }
  .items {
    position: relative;
    display: flex;
    flex-direction: column;
    flex-shrink: 0;
    gap: var(--space-1);
    margin: 0;
    padding: 0;
    list-style: none;
  }
  .items:global([data-resizing]) {
    overflow-y: clip;
    overflow-clip-margin: var(--space-1);
  }
  .heading {
    display: flex;
    flex-shrink: 0;
    align-items: flex-end;
    box-sizing: border-box;
    height: var(--row);
    margin: 0;
    padding: 0 var(--space-2) var(--space-1);
    color: var(--dim);
    font-size: var(--text-section);
    font-weight: var(--wt-section);
    line-height: var(--lh-footnote);
    --rond: var(--rond-label);
  }
  .heading span {
    display: block;
    min-width: 0;
    overflow: hidden;
    text-overflow: ellipsis;
    white-space: nowrap;
  }
  .plate {
    position: absolute;
    top: 0;
    left: 0;
    border-radius: var(--nav-radius);
    corner-shape: var(--corner-capsule);
    background: var(--nav-active-bg);
    box-shadow: var(--nav-active-shadow);
    pointer-events: none;
  }
  .tile {
    position: relative;
    display: flex;
  }
  .state {
    position: absolute;
    right: calc(var(--space-1) / -2);
    bottom: calc(var(--space-1) / -2);
    display: flex;
    padding: 2px;
    border-radius: 50%;
    background: var(--bg-sunken);
  }
  .state--rail {
    right: auto;
    bottom: 0.25rem;
    left: 1.25rem;
    opacity: 0;
    transition: opacity var(--fade-in) var(--curve-out);
  }
  .bar--collapsed .state--rail {
    opacity: 1;
  }
  .word {
    flex-shrink: 0;
    color: var(--material-text-muted);
    font-size: var(--text-caption);
  }
  .trail {
    display: flex;
    padding-inline: var(--space-1);
  }

  .foot {
    position: relative;
    display: flex;
    flex-shrink: 0;
    align-items: center;
    box-sizing: border-box;
    min-height: var(--row);
    padding-top: 0;
    padding-right: calc(var(--cell) + var(--space-1));
    transition:
      padding-top var(--glide),
      padding-right var(--glide);
  }
  .foot--plain {
    padding-right: 0;
  }
  .mine {
    display: flex;
    flex: 1;
    min-width: 0;
  }
  .fold {
    position: absolute;
    top: calc((100% - var(--row)) / 2);
    right: 0;
    display: grid;
    place-items: center;
    width: var(--cell);
    height: var(--row);
    padding: 0;
    border: none;
    border-radius: var(--nav-radius);
    corner-shape: var(--corner-capsule);
    background: none;
    color: var(--material-text-muted);
    transition:
      top var(--glide),
      right var(--glide),
      var(--tint);
  }

  :is(.words, .chev, .caps, .word, .trail, .heading span) {
    transition: opacity var(--fade-in) var(--curve-out);
  }
  .bar--collapsed :is(.words, .heading span) {
    opacity: 0;
    transition: opacity var(--fade-out) var(--curve-in);
  }
  .bar--collapsed :is(.chev, .caps, .word, .trail) {
    position: absolute;
    width: 1px;
    height: 1px;
    overflow: hidden;
    opacity: 0;
    transition:
      opacity var(--fade-out) var(--curve-in),
      position 0s var(--fade-out) allow-discrete,
      width 0s var(--fade-out) allow-discrete,
      height 0s var(--fade-out) allow-discrete,
      overflow 0s var(--fade-out) allow-discrete;
  }
  .bar--collapsed .head {
    padding: 0 0 0 calc((var(--cell) - var(--control-md)) / 2);
  }
  .bar--collapsed .search {
    height: var(--row);
    padding: 0 0 0 calc((var(--cell) - var(--glass)) / 2);
  }
  .bar--collapsed .me {
    height: var(--face);
  }
  .bar--collapsed .foot:not(.foot--alone, .foot--plain) {
    padding-top: calc(var(--row) + var(--space-1));
    padding-right: 0;
  }
  .bar--collapsed .fold {
    right: calc(100% - var(--cell));
  }
  .bar--collapsed .foot:not(.foot--alone) .fold {
    top: 0;
  }
  @media (pointer: coarse) {
    button.me,
    button.search {
      position: relative;
    }
    button.me::before,
    button.search::before,
    .fold::before {
      content: '';
      position: absolute;
      inset: min(0px, calc((100% - 2.75rem) / 2));
    }
    .bar--collapsed .foot .me {
      height: var(--row);
    }
  }
</style>
