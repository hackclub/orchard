<script lang="ts">
  import './overlays.css';
  import { untrack } from 'svelte';
  import Glyph from './Glyph.svelte';
  import Keys from './Keys.svelte';
  import Spinner from './Spinner.svelte';
  import { isTextField, matchesShortcut, parseShortcut, shortcutCaps, typesText } from './keys';
  import { modalKeys, modalLayer } from './modal.svelte';
  import { morphHeight } from './motion.svelte';
  import {
    countLabel,
    searchPalette,
    selectedIndex,
    type PaletteRow,
    type Segment
  } from './palette';
  import type { PaletteProps } from './types';

  let {
    open = $bindable(false),
    query = $bindable(''),
    items = [],
    actions = [],
    groups = [],
    origin = undefined,
    onSelect = undefined,
    oncommand = undefined,
    placeholder = 'Search or run a command',
    label = 'Command palette',
    shortcut = 'mod+k',
    loading = false,
    limit = 8,
    flush = false
  }: PaletteProps = $props();

  const uid = $props.id();
  const SKELETON = ['58%', '42%', '66%', '50%'];

  let dialogEl = $state<HTMLDialogElement | null>(null);
  let input = $state<HTMLInputElement | null>(null);
  let scroller = $state<HTMLElement | null>(null);
  let rendered = $state(false);
  let picked = $state<string | null>(null);
  let pill = $state({ y: 0, h: 0, glide: false });
  let edges = $state({ top: false, bottom: false });

  const results = $derived(searchPalette({ query, items, actions, groups, limit }));
  const rows = $derived(results.rows);
  const active = $derived(selectedIndex(rows, picked));
  const current = $derived<PaletteRow | undefined>(rows[active]);
  const waiting = $derived(loading && rows.length === 0);
  const count = $derived(waiting ? 'Loading' : countLabel(rows.length, results.total));

  const pictured = (row: PaletteRow) => !!(row.image || row.icon || row.kind);
  const optionId = (row: PaletteRow) => `${uid}-${row.key}`;

  $effect(() => {
    if (open) rendered = true;
  });

  $effect(() => {
    void query;
    untrack(() => {
      picked = null;
      pill.glide = false;
      scroller?.scrollTo({ top: 0 });
    });
  });

  $effect(() => {
    void results;
    void rendered;
    void current;
    untrack(place);
  });

  $effect(() => {
    if (!scroller) return;
    const observer = new ResizeObserver(() => {
      place();
      syncEdges();
    });
    observer.observe(scroller);
    for (const child of scroller.children) observer.observe(child);
    void rows;
    return () => observer.disconnect();
  });

  function place() {
    const el = current ? document.getElementById(optionId(current)) : null;
    pill = {
      y: el?.offsetTop ?? 0,
      h: el?.offsetHeight ?? 0,
      glide: pill.glide && pill.h > 0
    };
  }

  function syncEdges() {
    if (!scroller) return;
    const { scrollTop, scrollHeight, clientHeight } = scroller;
    edges = { top: scrollTop > 1, bottom: scrollTop + clientHeight < scrollHeight - 1 };
  }

  function close() {
    open = false;
  }

  function escape() {
    if (query) query = '';
    else close();
  }

  function closed() {
    rendered = false;
    query = '';
    picked = null;
  }

  function choose(row: PaletteRow | undefined) {
    if (!row || !open) return;
    const { source } = row;
    close();
    if (source.type === 'action') source.action.run();
    else if (source.type === 'command') oncommand?.(source.command.id);
    else if (onSelect) onSelect(source.item);
    else location.assign(source.item.href);
  }

  function move(step: 1 | -1) {
    if (rows.length === 0) return;
    pill.glide = true;
    picked = rows[(active + step + rows.length) % rows.length].key;
    requestAnimationFrame(() => {
      if (!current) return;
      if (active === 0) scroller?.scrollTo({ top: 0 });
      else document.getElementById(optionId(current))?.scrollIntoView({ block: 'nearest' });
    });
  }

  function hasModifier(keys: string) {
    const { mod, ctrl, alt } = parseShortcut(keys);
    return mod || ctrl || alt;
  }

  function onkeydown(e: KeyboardEvent) {
    if (e.isComposing) return;
    const step =
      e.key === 'ArrowDown' || (e.ctrlKey && e.key === 'n')
        ? 1
        : e.key === 'ArrowUp' || (e.ctrlKey && e.key === 'p')
          ? -1
          : 0;
    if (step) {
      e.preventDefault();
      move(step);
      return;
    }
    if (e.key === 'Enter') {
      e.preventDefault();
      if (!e.repeat) choose(current);
      return;
    }
    const direct = rows.find(
      (row) => row.shortcut && hasModifier(row.shortcut) && matchesShortcut(e, row.shortcut)
    );
    if (!direct) return;
    e.preventDefault();
    e.stopPropagation();
    if (!e.repeat) choose(direct);
  }

  function onwindowkeydown(e: KeyboardEvent) {
    if (!shortcut || e.defaultPrevented || e.repeat || !matchesShortcut(e, shortcut)) return;
    if (typesText(shortcut) && isTextField(e.target)) return;
    e.preventDefault();
    open = !open;
  }
</script>

<svelte:window onkeydown={onwindowkeydown} />

{#if rendered}
  <dialog
    bind:this={dialogEl}
    tabindex="-1"
    class="palette"
    class:palette--closing={!open}
    aria-label={label}
    onclick={(e) => {
      if (e.target === dialogEl) close();
    }}
    onkeydown={(e) => modalKeys(e, dialogEl, escape)}
    oncancel={(e) => {
      e.preventDefault();
      escape();
    }}
    onclose={() => {
      close();
      closed();
    }}
    {@attach modalLayer({
      closing: () => !open,
      onClosed: closed,
      land: () => input?.focus({ preventScroll: true }),
      from: () => ({ opacity: 0, scale: 0.97, y: -6 }),
      enter: 'snappy',
      leave: 'snappy',
      opener: () => origin?.()
    })}
  >
    <div class="bar">
      <span class="lead"><Glyph name="search" /></span>
      <input
        bind:this={input}
        bind:value={query}
        type="text"
        class="field"
        role="combobox"
        aria-label={placeholder}
        aria-expanded={rows.length > 0}
        aria-controls="{uid}-list"
        aria-autocomplete="list"
        aria-activedescendant={current ? optionId(current) : undefined}
        autocomplete="off"
        autocapitalize="off"
        spellcheck="false"
        {placeholder}
        {onkeydown}
      />
      {#if loading}<span class="busy"><Spinner size={14} /></span>{/if}
    </div>

    <div class="morph" {@attach morphHeight}>
      <div class="body">
        <div
          class="well"
          data-fade-top={edges.top || undefined}
          data-fade-bottom={edges.bottom || undefined}
        >
          <div
            class="scroller"
            id="{uid}-list"
            role="listbox"
            aria-label="Results"
            aria-busy={loading || undefined}
            bind:this={scroller}
            onscroll={syncEdges}
          >
            {#if current}
              <span
                class="pill"
                class:pill--glide={pill.glide}
                role="presentation"
                style:height="{pill.h}px"
                style:transform="translateY({pill.y}px)"
              ></span>
            {/if}
            {#if waiting}
              <div class="skeletons" role="presentation">
                {#each SKELETON as width (width)}
                  <span class="skeleton">
                    <span class="bone bone--icon"></span>
                    <span class="bone" style:width></span>
                  </span>
                {/each}
              </div>
            {:else if rows.length === 0}
              <p class="none" role="presentation">
                {#if results.term}
                  <span class="none-title">No matches for “{results.term}”</span>
                  <span class="none-hint">Check the spelling or try a shorter word.</span>
                {:else}
                  <span class="none-title">Nothing to search yet</span>
                  <span class="none-hint">Commands and pages appear here once there are some.</span>
                {/if}
              </p>
            {/if}
            {#each results.sections as section (section.key)}
              <div class="set" role="group" aria-labelledby="{uid}-title-{section.key}">
                <div class="heading" id="{uid}-title-{section.key}">{section.title}</div>
                {#each section.rows as row (row.key)}
                  {@render option(row, !flush || section.rows.some(pictured))}
                {/each}
              </div>
            {/each}
          </div>
        </div>
        <div class="foot">
          <span class="count" role="status">{count}</span>
          <span class="hints">
            <span class="hint"><Keys keys={['↑', '↓']} /> Move</span>
            <span class="hint"><Keys keys={['↵']} /> Open</span>
            <span class="hint hint--wide"><Keys keys={['Esc']} /> Close</span>
          </span>
        </div>
      </div>
    </div>
  </dialog>
{/if}

{#snippet marks(list: Segment[])}{#each list as part, i (i)}{#if part.hit}<mark class="hit"
        >{part.text}</mark
      >{:else}{part.text}{/if}{/each}{/snippet}

{#snippet option(row: PaletteRow, led: boolean)}
  <div
    id={optionId(row)}
    class="option"
    class:option--flush={!led}
    role="option"
    tabindex="-1"
    aria-selected={row === current}
    onpointermove={() => {
      if (row === current) return;
      pill.glide = true;
      picked = row.key;
    }}
    onmousedown={(e) => e.preventDefault()}
    onclick={() => choose(row)}
    onkeydown={(e) => {
      if (e.key === 'Enter' && !e.repeat) choose(row);
    }}
  >
    {#if led}
      <span class="lead" aria-hidden="true">
        {#if row.image}
          <img class="image" src={row.image} alt="" />
        {:else if row.icon}
          {@const Icon = row.icon}
          <Icon size={16} />
        {:else if row.kind}
          <Glyph name={row.kind} weight={1.75} />
        {/if}
      </span>
    {/if}
    <span class="name">{@render marks(row.label)}</span>
    {#if row.detail}<span class="detail">{@render marks(row.detail)}</span>{/if}
    {#if row.status}
      {@const Icon = row.status.icon}
      <span class="trail state" data-tone={row.status.kind}>
        <Icon size={14} />
        <span class="state-text">{row.status.label}</span>
      </span>
    {:else if row.shortcut}
      <span class="trail"><Keys keys={shortcutCaps(row.shortcut)} /></span>
    {/if}
  </div>
{/snippet}

<style>
  .palette {
    --top: clamp(1rem, 14vh, 9rem);
    --inset: 0.375rem;
    --inner: calc((var(--radius-panel) - var(--inset)) * var(--corner-scale));
    position: fixed;
    inset: var(--top) 1rem auto;
    width: auto;
    max-width: 38rem;
    max-height: none;
    margin: 0 auto;
    padding: 0;
    overflow: hidden;
    border: none;
    border-radius: calc(var(--radius-panel) * var(--corner-scale));
    corner-shape: var(--corner);
    background: var(--neutral-raised);
    box-shadow:
      inset 0 0.5px 0 color-mix(in oklab, var(--on-solid) 14%, transparent),
      var(--shadow-overlay);
    color: var(--text-default);
    transform-origin: 50% 1.625rem;
  }
  .palette:focus {
    outline: none;
  }
  .palette::backdrop {
    background: color-mix(in oklab, black 22%, transparent);
    opacity: 1;
    transition: opacity var(--fade-long) var(--curve-out);
  }
  :global(:root.dark) .palette::backdrop {
    background: color-mix(in oklab, black 45%, transparent);
  }
  @starting-style {
    .palette[open]::backdrop {
      opacity: 0;
    }
  }
  .palette--closing::backdrop {
    opacity: 0;
    transition: opacity var(--fade-out) var(--curve-in);
  }

  .bar {
    display: flex;
    align-items: center;
    gap: 0.625rem;
    height: 3.25rem;
    padding: 0 1rem 0 0.8125rem;
    color: var(--text-muted);
  }
  .field {
    flex: 1;
    min-width: 0;
    height: 100%;
    padding: 0;
    border: none;
    outline: none;
    background: none;
    color: var(--text-default);
    font: inherit;
    font-variation-settings: 'ROND' var(--rond);
    font-size: var(--text-headline);
    appearance: none;
  }
  .field::placeholder {
    color: var(--text-muted);
  }
  @media (pointer: coarse) {
    .field {
      font-size: 1rem;
    }
  }
  .busy {
    display: inline-flex;
  }

  .morph:global([data-morphing]) {
    overflow: clip;
  }
  .body {
    display: flow-root;
    border-top: 0.5px solid var(--rule);
  }
  .well {
    position: relative;
  }
  .well::before,
  .well::after {
    content: '';
    position: absolute;
    right: 0;
    left: 0;
    z-index: 2;
    height: 1.25rem;
    pointer-events: none;
    opacity: 0;
    transition: opacity var(--fade-in) var(--curve-out);
  }
  .well::before {
    top: 0;
    background: linear-gradient(var(--neutral-raised), transparent);
  }
  .well::after {
    bottom: 0;
    background: linear-gradient(transparent, var(--neutral-raised));
  }
  .well[data-fade-top]::before,
  .well[data-fade-bottom]::after {
    opacity: 1;
  }
  .scroller {
    position: relative;
    max-height: min(24rem, calc(100dvh - var(--top) - 7rem));
    padding: var(--inset);
    overflow-y: auto;
    overscroll-behavior: contain;
    scrollbar-width: none;
  }
  .scroller::-webkit-scrollbar {
    display: none;
  }
  .pill {
    position: absolute;
    top: 0;
    right: var(--inset);
    left: var(--inset);
    border-radius: var(--inner);
    corner-shape: var(--corner);
    background: var(--float-hover);
    pointer-events: none;
  }
  .pill--glide {
    transition: transform var(--spring-snap-duration) var(--spring-snap);
  }

  .heading {
    padding: 0.75rem 0.5rem 0.375rem;
    color: var(--text-muted);
    font-size: var(--text-caption);
    line-height: var(--lh-caption);
    font-weight: var(--weight-medium);
    user-select: none;
  }
  .set:first-of-type .heading {
    padding-top: 0.5rem;
  }
  .option {
    position: relative;
    display: flex;
    align-items: center;
    gap: 0.625rem;
    height: 2.375rem;
    padding: 0 0.625rem 0 0.4375rem;
    border-radius: var(--inner);
    corner-shape: var(--corner);
    font-size: var(--text-body);
    cursor: pointer;
    user-select: none;
  }
  .option--flush {
    padding-left: 0.5rem;
  }
  .option:active {
    background: var(--float-press);
  }
  .lead {
    display: inline-flex;
    flex-shrink: 0;
    align-items: center;
    justify-content: center;
    width: 1.5rem;
    height: 1.5rem;
    color: var(--text-muted);
  }
  .image {
    width: 1.25rem;
    height: 1.25rem;
    border-radius: calc(var(--radius-xs) * var(--corner-scale));
    corner-shape: var(--corner);
    object-fit: cover;
  }
  .name,
  .detail,
  .state-text {
    overflow-x: clip;
    text-overflow: ellipsis;
    white-space: nowrap;
  }
  .name {
    flex: 0 1 auto;
    min-width: 0;
  }
  .detail {
    flex: 1 1 0;
    min-width: 0;
    color: var(--text-muted);
    font-size: var(--text-callout);
  }
  .hit {
    background: none;
    color: inherit;
    font-weight: var(--weight-semibold);
  }
  .trail {
    display: inline-flex;
    flex-shrink: 0;
    align-items: center;
    gap: 0.375rem;
    margin-left: auto;
  }
  .state {
    color: var(--text-muted);
    font-size: var(--text-caption);
  }
  .state[data-tone='success'] {
    color: var(--status-success);
  }
  .state[data-tone='warning'] {
    color: var(--status-warning);
  }
  .state[data-tone='error'] {
    color: var(--status-error);
  }
  .state[data-tone='info'],
  .state[data-tone='progress'] {
    color: var(--status-info);
  }
  .state-text {
    color: var(--text-muted);
  }

  .none {
    display: flex;
    flex-direction: column;
    gap: 0.25rem;
    margin: 0;
    padding: 0.875rem 0.5rem;
    font-size: var(--text-body);
    line-height: var(--lh-body);
    overflow-wrap: anywhere;
  }
  .none-hint {
    color: var(--text-muted);
    font-size: var(--text-callout);
    line-height: var(--lh-callout);
  }

  .skeletons {
    display: flex;
    flex-direction: column;
  }
  .skeleton {
    display: flex;
    align-items: center;
    gap: 0.625rem;
    height: 2.375rem;
    padding: 0 0.4375rem;
  }
  .bone {
    height: 0.625rem;
    border-radius: var(--radius-xs);
    background: color-mix(in oklab, var(--neutral-10) 8%, transparent);
  }
  .bone--icon {
    flex-shrink: 0;
    width: 1.25rem;
    height: 1.25rem;
    margin-inline: 0.125rem;
  }

  .foot {
    display: flex;
    align-items: center;
    justify-content: space-between;
    gap: 1rem;
    height: 2.5rem;
    padding: 0 0.75rem 0 0.875rem;
    border-top: 0.5px solid var(--rule);
    color: var(--text-muted);
    font-size: var(--text-caption);
  }
  .count {
    min-width: 0;
    white-space: nowrap;
    font-variant-numeric: tabular-nums;
    --rond: var(--rond-data);
  }
  .hints,
  .hint {
    display: inline-flex;
    align-items: center;
    white-space: nowrap;
  }
  .hints {
    gap: 0.875rem;
  }
  .hint {
    gap: 0.375rem;
  }
  @media (max-width: 480px) {
    .hint--wide {
      display: none;
    }
  }
</style>
