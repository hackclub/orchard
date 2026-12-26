<script lang="ts">
  import { on } from 'svelte/events';
  import type { SidebarItem, SidebarProps, StatusMeta } from '../../contracts';
  import { edges } from './edges.svelte';
  import { flyout } from './float';
  import Glyph from './Glyph.svelte';
  import { hint, isTruncated } from './hint';
  import { indicator } from './indicator.svelte';
  import { initial } from './initial';
  import { nextIndex, uniqueKeys } from './keys';
  import NavItem from './NavItem.svelte';
  import StatusMark from './StatusMark.svelte';

  let {
    org,
    user,
    sections = [],
    onSearch,
    liquid = false,
    collapsed = $bindable(false),
    onToggle,
    orgMenu,
    userMenu,
    userAvatar,
    userBadge = 0,
    children,
    label = 'Main',
    class: className
  }: SidebarProps = $props();

  const id = $props.id();
  let list: HTMLElement;
  let orgButton = $state<HTMLElement>();
  let userButton = $state<HTMLElement>();
  let orgOpen = $state(false);
  let userOpen = $state(false);
  let current = $state<HTMLElement>();

  const foldLabel = $derived(collapsed ? 'Expand sidebar' : 'Collapse sidebar');

  function toggle() {
    if (onToggle) onToggle();
    else collapsed = !collapsed;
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

  const tipOf = (item: SidebarItem) =>
    collapsed
      ? [item.label, item.count, item.status?.label].filter((part) => part !== undefined).join(', ')
      : undefined;
</script>

{#snippet word(status?: StatusMeta)}
  {#if status && !collapsed}<span class="word" aria-hidden="true">{status.label}</span>{/if}
{/snippet}

{#snippet orgFace()}
  <span class="avatar avatar--org">
    {#if org.avatar}<img src={org.avatar} alt="" />{:else}{initial(org.name)}{/if}
  </span>
  <span class="words">
    <span class="name" data-allow-clip>{org.name}</span>
    {#if org.plan}<span class="plan" data-allow-clip>{org.plan}</span>{/if}
  </span>
  {#if orgMenu}<span class="chev"><Glyph name="chevrons-up-down" size={14} /></span>{/if}
{/snippet}

{#snippet userFace()}
  <span class="person">
    <span class="avatar">
      {#if userAvatar}{@render userAvatar()}{:else if user.avatar}<img
          src={user.avatar}
          alt=""
        />{:else}{initial(user.handle)}{/if}
    </span>
    {#if userBadge > 0}<span class="pip">{userBadge > 99 ? '99+' : userBadge}</span>{/if}
  </span>
  <span class="words"><span class="handle" data-allow-clip>@{user.handle}</span></span>
{/snippet}

<nav class={['bar', className]} class:bar--collapsed={collapsed} aria-label={label}>
  {#if orgMenu}
    <button
      bind:this={orgButton}
      type="button"
      class="head"
      aria-expanded={orgOpen}
      popovertarget="{id}-org"
      {@attach hint(hintFor(org.name, orgOpen), 'right')}>{@render orgFace()}</button
    >
    <div
      id="{id}-org"
      class="menu"
      popover="auto"
      role="group"
      aria-label={org.name}
      ontoggle={(event) => (orgOpen = event.newState === 'open')}
      {@attach flyout(() => orgButton, { side: 'bottom', align: 'start' })}
    >
      {@render orgMenu()}
    </div>
  {:else}
    <div class="head" {@attach hint(hintFor(org.name, false), 'right')}>{@render orgFace()}</div>
  {/if}

  {#if onSearch}
    <button
      type="button"
      class="search"
      onclick={onSearch}
      {@attach hint(() => (collapsed ? 'Search' : null), 'right')}
    >
      <Glyph name="search" size={16} />
      <span class="words">Search</span>
    </button>
  {/if}

  <div
    class="list"
    bind:this={list}
    {@attach roving}
    {@attach find}
    {@attach edges('y', () => sections)}
  >
    {#if children}
      {@render children()}
    {:else}
      {#if liquid}
        <span
          class="plate"
          aria-hidden="true"
          {@attach indicator(() => current, { axis: 'y', stretch: 0.2 })}
        ></span>
      {/if}
      <span class="marker" aria-hidden="true" {@attach indicator(() => current, { axis: 'y' })}
      ></span>
      {#each sections as section, s (s)}
        {@const keys = uniqueKeys(section.items.map((item) => item.href))}
        {#if section.label}<p class="heading" id="{id}-{s}"><span>{section.label}</span></p>{/if}
        <ul class="items" aria-labelledby={section.label ? `${id}-${s}` : undefined}>
          {#each section.items as item, i (keys[i])}
            <li>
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
                      {initial(item.label)}
                      {#if item.status}<span class="state"
                          ><StatusMark meta={item.status} dot /></span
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
                    {#if item.status}<span class="trail"><StatusMark meta={item.status} dot /></span
                      >{/if}
                  {/snippet}
                </NavItem>
              {/if}
            </li>
          {/each}
        </ul>
      {/each}
    {/if}
  </div>

  <div class="foot">
    {#if userMenu}
      <button
        bind:this={userButton}
        type="button"
        class="me"
        aria-expanded={userOpen}
        popovertarget="{id}-user"
        {@attach hint(hintFor(`@${user.handle}`, userOpen), 'right')}>{@render userFace()}</button
      >
      <div
        id="{id}-user"
        class="menu"
        popover="auto"
        role="group"
        aria-label="@{user.handle}"
        ontoggle={(event) => (userOpen = event.newState === 'open')}
        {@attach flyout(() => userButton, { side: 'top', align: 'start' })}
      >
        {@render userMenu()}
      </div>
    {:else}
      <div class="me" {@attach hint(hintFor(`@${user.handle}`, false), 'right')}>
        {@render userFace()}
      </div>
    {/if}
    <button
      type="button"
      class="fold"
      aria-label={foldLabel}
      aria-expanded={!collapsed}
      onclick={toggle}
      {@attach hint(() => foldLabel, 'right')}
    >
      <Glyph name="panel" size={16} strokeWidth={1.75} />
    </button>
  </div>
</nav>

<style>
  .bar {
    --gutter: 0.75rem;
    --stem: 0.375rem;
    --row: var(--nav-row-h, 2.25rem);
    --nav-radius: calc(var(--radius-control) * var(--corner-scale));
    display: flex;
    flex-direction: column;
    gap: 0.75rem;
    box-sizing: border-box;
    width: var(--sidebar-w, 15rem);
    max-width: 100%;
    height: 100%;
    min-height: 0;
    padding: 0.75rem var(--gutter);
    background: var(--bg-sunken);
    box-shadow: inset -1px 0 var(--border-default);
    color: var(--text-default);
    font-variation-settings: 'ROND' var(--rond);
    overflow: hidden;
    transition: width var(--spring-glide-duration) var(--spring-glide);
  }
  .bar--collapsed {
    width: calc(var(--row) + var(--gutter) * 2);
  }
  .bar :global(:focus-visible) {
    outline: var(--focus-ring-width) solid var(--focus-ring-color);
    outline-offset: -2px;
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
    corner-shape: var(--corner);
    background: none;
    color: inherit;
    font: inherit;
    text-align: start;
  }
  .head {
    gap: 0.625rem;
    height: 2.75rem;
    padding: 0 0.5rem 0 0.125rem;
  }
  .search {
    gap: 0.625rem;
    height: var(--row);
    padding: 0 0.625rem;
    background: var(--bg-surface);
    box-shadow: var(--shadow-raised);
    color: var(--text-muted);
    font-size: var(--text-body);
  }
  .me {
    flex: 1;
    gap: 0.625rem;
    min-width: 0;
    height: var(--row);
    padding: 0 0.375rem;
    font-size: var(--text-callout);
    font-weight: var(--weight-medium);
  }
  button.head,
  button.me,
  button.search,
  .fold {
    cursor: pointer;
    transition: background-color var(--dur-fast) ease;
  }
  button.head:hover,
  button.me:hover,
  .fold:hover,
  button[aria-expanded='true']:is(.head, .me) {
    background: var(--float-hover);
  }
  button.search:hover {
    background: var(--bg-hover);
    color: var(--text-default);
  }

  .avatar {
    display: grid;
    flex-shrink: 0;
    place-items: center;
    width: 1.5rem;
    height: 1.5rem;
    overflow: hidden;
    border-radius: calc(var(--radius-xs) * var(--corner-scale));
    corner-shape: var(--corner);
    background: var(--neutral-7);
    color: var(--on-solid);
    font-size: var(--text-caption);
    font-weight: var(--weight-semibold);
  }
  .avatar--org {
    width: 2rem;
    height: 2rem;
    border-radius: calc(var(--radius-sm) * var(--corner-scale));
    background: var(--text-default);
    color: var(--bg-surface);
    font-size: var(--text-headline);
  }
  .avatar img {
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
    top: -0.625rem;
    right: -0.625rem;
    display: grid;
    place-items: center;
    min-width: 1rem;
    height: 1rem;
    box-sizing: border-box;
    padding: 0 0.1875rem;
    border-radius: var(--radius-pill);
    background: var(--accent-solid);
    box-shadow: 0 0 0 1.5px var(--bg-sunken);
    color: var(--on-solid);
    font-size: var(--text-micro);
    font-variant-numeric: tabular-nums;
    line-height: 1;
  }
  .words {
    display: flex;
    flex: 1;
    flex-direction: column;
    min-width: 0;
  }
  .name,
  .plan,
  .handle {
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
    color: var(--text-muted);
    font-size: var(--text-caption);
    line-height: var(--lh-caption);
  }
  .handle {
    font-feature-settings: var(--font-features-ident);
    --rond: var(--rond-ident);
  }
  .chev {
    display: flex;
    flex-shrink: 0;
    color: var(--text-faint);
  }

  .list {
    position: relative;
    display: flex;
    flex: 1;
    flex-direction: column;
    min-height: 0;
    margin-inline: calc(var(--gutter) * -1);
    padding-inline: var(--gutter);
    overflow-x: hidden;
    overflow-y: auto;
    scrollbar-width: none;
  }
  .list:global([data-more-end]) {
    mask-image: linear-gradient(to top, transparent, black 2rem);
  }
  .list:global([data-more-start]) {
    mask-image: linear-gradient(to bottom, transparent, black 2rem);
  }
  .list:global([data-more-start][data-more-end]) {
    mask-image: linear-gradient(
      to bottom,
      transparent,
      black 2rem,
      black calc(100% - 2rem),
      transparent
    );
  }
  .items {
    display: flex;
    flex-direction: column;
    flex-shrink: 0;
    gap: 0.125rem;
    margin: 0 0 0 calc(var(--stem) - var(--gutter));
    padding: 0 0 0 calc(var(--gutter) - var(--stem));
    background: linear-gradient(var(--border-strong), var(--border-strong)) 0 0.5rem / 1px
      calc(100% - 1rem) no-repeat;
    list-style: none;
  }
  .heading {
    position: relative;
    flex-shrink: 0;
    box-sizing: border-box;
    height: 2.5rem;
    margin: 0;
    padding: 1.125rem 0.5rem 0.375rem;
    color: var(--text-muted);
    font-size: var(--text-caption);
    font-weight: var(--weight-medium);
    line-height: 1rem;
  }
  .heading span {
    display: block;
    overflow: hidden;
    text-overflow: ellipsis;
    white-space: nowrap;
  }
  .heading::after {
    content: '';
    position: absolute;
    top: 50%;
    left: 0.5rem;
    width: calc(var(--row) - 1rem);
    height: 1px;
    background: var(--border-strong);
    opacity: 0;
    transition: opacity var(--fade-in) var(--curve-out);
  }
  .marker,
  .plate {
    position: absolute;
    top: 0;
    left: 0;
    opacity: 0;
    pointer-events: none;
  }
  .plate {
    border-radius: var(--nav-radius);
    corner-shape: var(--corner);
    background: var(--nav-active-bg);
    box-shadow: var(--nav-active-shadow);
  }
  .marker::before {
    content: '';
    position: absolute;
    top: 0.5rem;
    bottom: 0.5rem;
    left: calc(var(--stem) - var(--gutter) - 1px);
    width: 3px;
    border-radius: var(--radius-pill);
    background: var(--accent);
  }
  .tile {
    position: relative;
    display: grid;
    place-items: center;
    width: 1.5rem;
    height: 1.5rem;
    border-radius: calc(var(--radius-xs) * var(--corner-scale));
    corner-shape: var(--corner);
    background: var(--fill-medium);
    color: var(--text-muted);
    font-size: var(--text-caption);
    font-weight: var(--weight-semibold);
  }
  .state {
    position: absolute;
    right: -0.1875rem;
    bottom: -0.1875rem;
    display: flex;
    padding: 2px;
    border-radius: 50%;
    background: var(--bg-sunken);
  }
  .word {
    flex-shrink: 0;
    color: var(--text-muted);
    font-size: var(--text-caption);
  }
  .trail {
    display: flex;
    padding-inline: 0.25rem;
  }

  .foot {
    display: flex;
    flex-shrink: 0;
    align-items: center;
    gap: 0.25rem;
  }
  .fold {
    display: grid;
    flex-shrink: 0;
    place-items: center;
    width: var(--row);
    height: var(--row);
    padding: 0;
    border: none;
    border-radius: var(--nav-radius);
    corner-shape: var(--corner);
    background: none;
    color: var(--text-muted);
  }
  .fold:hover {
    color: var(--text-default);
  }

  .bar--collapsed :is(.words, .heading span) {
    position: absolute;
    width: 1px;
    height: 1px;
    overflow: hidden;
    clip-path: inset(50%);
  }
  .bar--collapsed .chev {
    display: none;
  }
  .bar--collapsed .heading::after {
    opacity: 1;
  }
  .bar--collapsed .trail {
    position: absolute;
    top: 0.125rem;
    right: 0.125rem;
    padding: 0;
  }
  .bar--collapsed .foot {
    flex-direction: column-reverse;
    align-items: flex-start;
  }
  .bar--collapsed .me {
    flex: none;
  }
  .bar--collapsed .head {
    padding-right: 0;
  }

  .menu {
    position: fixed;
    inset: auto;
    flex-direction: column;
    gap: 0.125rem;
    min-width: 13rem;
    max-width: calc(100vw - 1rem);
    margin: 0;
    padding: var(--float-pad);
    border: none;
    border-radius: var(--float-r);
    corner-shape: var(--corner);
    background: var(--bg-overlay);
    box-shadow: var(--shadow-floating);
    color: var(--text-default);
    opacity: 0;
    transition: opacity var(--fade-in) var(--curve-out);
  }
  .menu:popover-open {
    display: flex;
    opacity: 1;
  }
  @starting-style {
    .menu:popover-open {
      opacity: 0;
    }
  }
</style>
