<script lang="ts" module>
  const warmed = new Set<string>();
</script>

<script lang="ts">
  import Icon from '../icons/Icon.svelte';
  import './overlays.css';
  import { untrack } from 'svelte';
  import { ArrowLeftRight, Calculator, Check } from '@lucide/svelte';
  import RowBones from '../content/RowBones.svelte';
  import StatusDot from '../content/StatusDot.svelte';
  import AppIcon from '../shell/AppIcon.svelte';
  import Glyph from './Glyph.svelte';
  import Keys from './Keys.svelte';
  import Spinner from './Spinner.svelte';
  import Button from '../forms/Button.svelte';
  import { isTextField, matchesShortcut, parseShortcut, shortcutCaps, typesText } from './keys';
  import { modalKeys, modalLayer } from './modal.svelte';
  import { morphHeight, openedFrom } from './motion.svelte';
  import {
    RECENT_KEPT,
    countLabel,
    scopeOf,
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
    error = undefined,
    onretry = undefined,
    limit = 8,
    recentKey = undefined,
    joinApps = false,
    answers = false,
    flush = false
  }: PaletteProps = $props();

  const uid = $props.id();
  const COPIED_MS = 1600;
  const SCOPES = { all: '', commands: 'Actions', projects: 'Projects' };

  let dialogEl = $state<HTMLDialogElement | null>(null);
  let input = $state<HTMLInputElement | null>(null);
  let scroller = $state<HTMLElement | null>(null);
  let rendered = $state(false);
  let picked = $state<string | null>(null);
  let pill = $state({ y: 0, h: 0 });
  let edges = $state({ top: false, bottom: false });
  let copied = $state(false);
  let recent = $state<string[]>([]);
  let copyTimer: ReturnType<typeof setTimeout> | undefined;
  let filterTimer: ReturnType<typeof setTimeout> | undefined;
  let filtering = false;
  let lastQuery = '';
  const FILTER_REST = 300;

  const results = $derived(
    searchPalette({
      query,
      items,
      actions,
      groups,
      limit,
      joinApps,
      answers,
      recent: recentKey ? recent : undefined
    })
  );
  const rows = $derived(results.rows);
  const active = $derived(selectedIndex(rows, picked));
  const current = $derived<PaletteRow | undefined>(rows[active]);
  const waiting = $derived(loading && rows.length === 0);
  const failure = $derived(loading ? undefined : error);
  const count = $derived(
    waiting ? 'Loading' : failure && !rows.length ? '' : countLabel(rows.length, results.total)
  );

  const scope = $derived(scopeOf(query));
  const hints = $derived.by(() => {
    const { type } = current?.source ?? {};
    const list: { keys: string[]; label: string; done?: boolean; wide?: boolean }[] = [
      { keys: ['↑', '↓'], label: 'Move', wide: true }
    ];
    if (type === 'answer')
      list.push(
        copied
          ? { keys: [], label: 'Copied', done: true }
          : { keys: shortcutCaps('mod+c'), label: 'Copy' }
      );
    else list.push({ keys: ['↵'], label: type === 'action' ? 'Run' : 'Open' });
    if (linkOf(current)) list.push({ keys: shortcutCaps('mod+enter'), label: 'Visit' });
    list.push({ keys: ['Esc'], label: query ? 'Clear' : 'Close', wide: true });
    return list;
  });

  const linkOf = (row: PaletteRow | undefined) =>
    row?.source.type === 'item' ? row.source.item.url : undefined;
  const pictured = (row: PaletteRow) => !!(row.image || row.icon || row.kind);
  const optionId = (row: PaletteRow) => `${uid}-${row.key}`;

  let leftWith: string | null = null;

  $effect(() => {
    const showing = open;
    untrack(() => {
      if (!showing) {
        leftWith = rendered ? query : null;
        return;
      }
      if (rendered && leftWith !== null && query === leftWith) {
        query = '';
        picked = null;
        copied = false;
      }
      leftWith = null;
      rendered = true;
    });
  });

  $effect(() => {
    if (!recentKey) return;
    try {
      const saved: unknown = JSON.parse(localStorage.getItem(recentKey) ?? '[]');
      recent = Array.isArray(saved) ? saved.filter((id) => typeof id === 'string') : [];
    } catch {
      recent = [];
    }
  });

  $effect(() => {
    const urls = items
      .flatMap((item) => [item.icon, item.projectIcon])
      .filter((url): url is string => !!url && !warmed.has(url));
    if (urls.length === 0) return;
    const warm = () => {
      for (const url of urls) {
        warmed.add(url);
        const img = new Image();
        img.decoding = 'async';
        img.src = url;
      }
    };
    if ('requestIdleCallback' in window) {
      const handle = requestIdleCallback(warm, { timeout: 1500 });
      return () => cancelIdleCallback(handle);
    }
    const handle = setTimeout(warm, 300);
    return () => clearTimeout(handle);
  });

  $effect(() => () => {
    clearTimeout(copyTimer);
    clearTimeout(filterTimer);
  });

  function rested() {
    if (loading) filterTimer = setTimeout(rested, FILTER_REST);
    else filtering = false;
  }

  $effect(() => {
    const typed = query;
    untrack(() => {
      picked = null;
      copied = false;
      scroller?.scrollTo({ top: 0 });
      if (typed === lastQuery) return;
      lastQuery = typed;
      if (!rendered) return;
      filtering = true;
      clearTimeout(filterTimer);
      filterTimer = setTimeout(rested, FILTER_REST);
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
    pill = { y: el?.offsetTop ?? 0, h: el?.offsetHeight ?? 0 };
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

  function clearSearch() {
    query = '';
    input?.focus({ preventScroll: true });
  }

  function closed() {
    rendered = false;
    filtering = false;
    clearTimeout(filterTimer);
    query = '';
    picked = null;
    copied = false;
  }

  function retry() {
    input?.focus({ preventScroll: true });
    onretry?.();
  }

  function remember(id: string) {
    if (!recentKey) return;
    recent = [id, ...recent.filter((other) => other !== id)].slice(0, RECENT_KEPT);
    try {
      localStorage.setItem(recentKey, JSON.stringify(recent));
    } catch {
      return;
    }
  }

  function copyBySelection(text: string) {
    if (!dialogEl) return false;
    const area = document.createElement('textarea');
    area.value = text;
    area.readOnly = true;
    area.style.cssText = 'position:absolute;opacity:0;pointer-events:none';
    dialogEl.append(area);
    area.select();
    let ok = false;
    try {
      ok = document.execCommand('copy');
    } catch {
      ok = false;
    }
    area.remove();
    input?.focus({ preventScroll: true });
    return ok;
  }

  async function copy(text: string) {
    try {
      await navigator.clipboard.writeText(text);
    } catch {
      if (!copyBySelection(text)) return;
    }
    copied = true;
    clearTimeout(copyTimer);
    copyTimer = setTimeout(() => (copied = false), COPIED_MS);
  }

  function choose(row: PaletteRow | undefined, visit = false) {
    if (!row || !open) return;
    const { source } = row;
    if (source.type === 'answer') {
      void copy(source.answer.copy);
      return;
    }
    if (source.type === 'item') remember(source.item.id);
    close();
    const link = visit ? linkOf(row) : undefined;
    if (link) {
      window.open(link, '_blank', 'noopener');
      return;
    }
    if (source.type === 'action') source.action.run();
    else if (source.type === 'command') oncommand?.(source.command.id);
    else if (onSelect) onSelect(source.item);
    else location.assign(source.item.href);
  }

  function move(step: 1 | -1) {
    if (rows.length === 0) return;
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
      if (!e.repeat) choose(current, e.metaKey || e.ctrlKey);
      return;
    }
    if (
      current?.source.type === 'answer' &&
      matchesShortcut(e, 'mod+c') &&
      input?.selectionStart === input?.selectionEnd
    ) {
      e.preventDefault();
      void copy(current.source.answer.copy);
      return;
    }
    const direct = rows.find(
      (row) => row.shortcut && hasModifier(row.shortcut) && matchesShortcut(e, row.shortcut)
    );
    const hidden = direct
      ? undefined
      : actions.find(
          ({ shortcut }) => shortcut && hasModifier(shortcut) && matchesShortcut(e, shortcut)
        );
    if (!direct && !hidden) return;
    e.preventDefault();
    e.stopPropagation();
    if (e.repeat) return;
    if (direct) {
      choose(direct);
      return;
    }
    close();
    hidden?.run();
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
    class="palette ui-layer ui-grow"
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
    onclose={(e) => {
      if (e.target === dialogEl && !dialogEl?.open) close();
    }}
    {@attach modalLayer({
      open: () => open,
      onClosed: closed,
      land: () => input?.focus({ preventScroll: true }),
      kind: 'palette',
      opener: () => origin?.(),
      origin: () => (openedFrom() ? (origin?.() ?? null) : null)
    })}
  >
    <div class="bar">
      <span class="glyph"><Glyph name="search" /></span>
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
      {#if scope !== 'all'}<span class="scope">{SCOPES[scope]}</span>{/if}
      {#if loading}<span class="busy"><Spinner size={14} /></span>{/if}
    </div>

    <div
      class="morph"
      {@attach (el) =>
        morphHeight(
          el,
          () => 'glide',
          () => filtering
        )}
    >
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
                role="presentation"
                style:height="{pill.h}px"
                style:top="{pill.y}px"
              ></span>
            {/if}
            {#if waiting}
              <RowBones icon quiet />
            {:else if rows.length === 0 && !failure}
              <div class="none" role="presentation">
                {#if results.term}
                  <span class="none-text">No matches for “{results.term}”</span>
                  <Button size="sm" onclick={clearSearch}>Clear search</Button>
                {:else}
                  <span class="none-text">Nothing to search yet</span>
                {/if}
              </div>
            {/if}
            {#each results.sections as section (section.key)}
              <div class="set" role="group" aria-labelledby="{uid}-title-{section.key}">
                <div class="heading" id="{uid}-title-{section.key}">{section.title}</div>
                {#each section.rows as row (row.key)}
                  {@render option(
                    row,
                    !flush || section.key === 'answer' || section.rows.some(pictured)
                  )}
                {/each}
              </div>
            {/each}
          </div>
        </div>
        <div class="failure-live" role="status">
          {#if failure}
            <div class="failure" class:failure--alone={!rows.length}>
              <span class="failure-text">{failure}</span>
              {#if onretry}<Button size="sm" onclick={retry}>Try again</Button>{/if}
            </div>
          {/if}
        </div>
        <div class="foot">
          <span class="count" role="status">{count}</span>
          <span class="hints">
            {#each hints as hint (hint.label)}
              <span class="hint" class:hint--wide={hint.wide} class:hint--done={hint.done}>
                {#if hint.done}<span class="copied"
                    ><Icon icon={Check} text="micro" weight="semibold" /></span
                  >{:else}<Keys keys={hint.keys} />{/if}
                {hint.label}
              </span>
            {/each}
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
    class:option--answer={row.source.type === 'answer'}
    role="option"
    tabindex="-1"
    aria-selected={row === current}
    onpointermove={() => {
      if (row === current) return;
      picked = row.key;
    }}
    onmousedown={(e) => e.preventDefault()}
    onclick={(e) => choose(row, e.metaKey || e.ctrlKey)}
    onkeydown={(e) => {
      if (e.key === 'Enter' && !e.repeat) choose(row);
    }}
  >
    {#if led}
      <span class="lead" aria-hidden="true">
        {#if row.source.type === 'answer'}
          {@const Mark = row.source.answer.type === 'sum' ? Calculator : ArrowLeftRight}
          <Icon icon={Mark} text="body" />
        {:else if row.image || row.kind === 'project'}
          <AppIcon
            name={row.label.map((part) => part.text).join('')}
            kind={row.kind}
            icon={row.image}
            size="sm"
          />
        {:else if row.icon}
          {@const Mark = row.icon}
          <Icon icon={Mark} text="body" />
        {:else if row.kind}
          <Glyph name={row.kind} />
        {/if}
      </span>
    {/if}
    <span class="name">{@render marks(row.label)}</span>
    {#if row.owner}
      <span class="owner" aria-hidden="true">
        <AppIcon name={row.owner.name} kind="project" icon={row.owner.image} size="xs" />
      </span>
    {/if}
    {#if row.detail}<span class="detail">{@render marks(row.detail)}</span>{/if}
    {#if row.source.type === 'answer'}
      <span class="trail">
        {#if copied}<span class="copied"><Icon icon={Check} text="footnote" weight="medium" /></span
          >{/if}
        <span class="answer">{row.source.answer.answer}</span>
      </span>
    {:else if row.status}
      <span class="trail state">
        {#if row.status.kind !== 'success'}{row.status.label}{/if}
        <StatusDot
          meta={row.status}
          size={8}
          label={row.status.kind === 'success' ? row.status.label : undefined}
        />
      </span>
    {:else if row.shortcut}
      <span class="trail"><Keys keys={shortcutCaps(row.shortcut)} /></span>
    {/if}
  </div>
{/snippet}

<style>
  .palette {
    --top: clamp(var(--space-16), 16vh, 9rem);
    --inset: calc(0.375rem + max(0px, (var(--radius-palette) - 0.875rem) / 4));
    --inner: max(var(--radius-floor), var(--radius-palette) - var(--inset));
    --edge: calc(var(--inset) + var(--space-1) * 2.75);
    --grown: calc((var(--inset) - 0.375rem) * 2);
    --bar-h: calc(var(--space-1) * 13 + var(--grown));
    --foot-h: calc(var(--space-1) * 9.5 + var(--grown));
    --row-h: calc(var(--space-1) * 9.5);
    --tint: color-mix(in oklab, var(--neutral-10) 6%, transparent);
    --float-item-r: var(--inner);
    position: fixed;
    inset: calc(var(--vv-top, 0px) + var(--top)) var(--space-4) auto;
    width: auto;
    max-width: 38rem;
    max-height: none;
    margin: 0 auto;
    padding: 0;
    overflow: hidden;
    border: none;
    border-radius: calc(var(--radius-palette) * var(--corner-scale));
    corner-shape: var(--corner);
    background: var(--bg-raised);
    box-shadow:
      inset 0 0.5px 0 color-mix(in oklab, var(--on-solid) 14%, transparent),
      var(--shadow-floating);
    color: var(--text-default);
  }
  .palette:not([open], [data-open]) {
    display: none;
  }
  .palette::backdrop {
    background: light-dark(
      color-mix(in oklab, var(--neutral-10) 12%, transparent),
      color-mix(in oklab, var(--neutral-1) 45%, transparent)
    );
  }
  @media (width < 48rem) {
    .palette {
      --top: var(--space-4);
    }
  }
  @media (pointer: coarse) {
    .palette {
      --row-h: var(--row-menu);
    }
  }
  .palette:focus {
    outline: none;
  }

  .bar {
    display: flex;
    align-items: center;
    gap: var(--float-item-gap);
    height: var(--bar-h);
    padding: 0 var(--space-4) 0 var(--edge);
    color: var(--text-muted);
  }
  .glyph {
    display: flex;
    flex-shrink: 0;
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
    color: var(--text-faint);
  }
  @media (pointer: coarse) {
    .field {
      font-size: var(--text-touch);
    }
  }
  .scope {
    display: flex;
    flex-shrink: 0;
    align-items: center;
    height: calc(var(--space-1) * 5.5);
    padding: 0 var(--space-2);
    border-radius: var(--radius-mark);
    corner-shape: var(--corner-capsule);
    background: var(--tint);
    font-size: var(--text-caption);
  }
  .busy {
    display: inline-flex;
  }

  .morph:global([data-morphing]) {
    overflow: clip;
  }
  .body {
    display: flow-root;
    border-top: 1px solid var(--border-default);
  }
  .well {
    position: relative;
  }
  .well[data-fade-top] {
    --fade-top: var(--space-5);
  }
  .well[data-fade-bottom] {
    --fade-bottom: var(--space-5);
  }
  .scroller {
    position: relative;
    max-height: min(
      24rem,
      calc(var(--vv-height, 100dvh) - var(--top) - var(--space-4) - var(--bar-h) - var(--foot-h))
    );
    padding: var(--inset);
    mask-image: linear-gradient(
      to bottom,
      transparent,
      black var(--fade-top, 0px),
      black calc(100% - var(--fade-bottom, 0px)),
      transparent
    );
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
    corner-shape: var(--corner-capsule);
    background: var(--tint);
    box-shadow: var(--mark-edge);
    pointer-events: none;
  }

  .heading {
    padding: var(--space-3) var(--space-2) calc(var(--space-1) * 1.5);
    color: var(--text-faint);
    font-size: var(--text-caption);
    line-height: var(--lh-caption);
    font-weight: var(--weight-semibold);
    user-select: none;
  }
  .set:first-of-type .heading {
    padding-top: var(--space-2);
  }
  .option {
    position: relative;
    display: flex;
    align-items: center;
    gap: var(--float-item-gap);
    height: var(--row-h);
    padding: 0 calc(var(--space-1) * 2.5) 0 calc(var(--space-1) * 1.75);
    border-radius: var(--inner);
    corner-shape: var(--corner-capsule);
    font-size: var(--text-body);
    cursor: default;
    user-select: none;
  }
  .option + .option {
    margin-top: var(--space-1);
  }
  .option--flush {
    padding-left: var(--space-2);
  }
  .option--answer {
    height: calc(var(--space-1) * 11);
  }
  .option:active {
    background: var(--float-press);
  }
  .lead {
    display: inline-flex;
    flex-shrink: 0;
    align-items: center;
    justify-content: center;
    width: var(--space-6);
    height: var(--space-6);
    color: var(--text-muted);
  }
  .owner {
    display: flex;
    flex-shrink: 0;
  }
  .owner + .detail {
    margin-left: calc(var(--space-1) * -0.75);
  }
  .answer {
    font-size: var(--text-title-3);
    font-variant-numeric: tabular-nums;
    letter-spacing: var(--track-title);
    white-space: nowrap;
    --rond: var(--rond-data);
  }
  .copied {
    display: flex;
    color: var(--accent);
  }
  .name,
  .detail {
    overflow-x: clip;
    text-overflow: ellipsis;
    white-space: nowrap;
    text-box: trim-both cap alphabetic;
  }
  .name {
    flex: 0 1 auto;
    min-width: 0;
  }
  .option--answer .name {
    color: var(--text-muted);
    font-variant-numeric: tabular-nums;
    --rond: var(--rond-data);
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
    font-weight: var(--weight-medium);
  }
  .trail {
    display: inline-flex;
    flex-shrink: 0;
    align-items: center;
    gap: var(--space-2);
    margin-left: auto;
  }
  .trail :global(.ui-kbds) {
    gap: var(--space-1);
  }
  .trail :global(.ui-kbd) {
    min-width: 0;
    height: auto;
    padding: 0;
    background: none;
    box-shadow: none;
    color: var(--text-faint);
    font-size: var(--text-callout);
    font-weight: var(--weight-regular);
  }
  .state {
    color: var(--text-muted);
    font-size: var(--text-caption);
  }
  .none {
    display: flex;
    align-items: center;
    justify-content: space-between;
    gap: var(--gap-row);
    padding: calc(var(--space-1) * 3.5) var(--space-2);
    color: var(--text-muted);
    font-size: var(--text-body);
    line-height: var(--lh-body);
  }
  .none-text {
    min-width: 0;
    overflow-wrap: anywhere;
  }
  .failure {
    display: flex;
    align-items: center;
    justify-content: space-between;
    gap: var(--gap-row);
    padding: var(--space-2) var(--space-2) var(--space-2) var(--edge);
    border-top: 1px solid var(--border-default);
    font-size: var(--text-callout);
    line-height: var(--lh-callout);
  }
  .failure--alone {
    border-top: 0;
    padding-block: var(--space-2) var(--space-3);
    font-size: var(--text-body);
    line-height: var(--lh-body);
  }
  .failure-text {
    min-width: 0;
    overflow-wrap: anywhere;
  }

  .foot {
    display: flex;
    align-items: center;
    justify-content: space-between;
    gap: var(--space-4);
    height: var(--foot-h);
    padding: 0 calc(var(--space-1) * 3.5) 0 var(--edge);
    border-top: 1px solid var(--border-default);
    color: var(--text-faint);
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
    gap: var(--space-3);
  }
  .hint {
    gap: var(--gap-control-sm);
  }
  .hint--done {
    color: var(--text-muted);
  }
  @media (max-width: 480px) {
    .hint--wide {
      display: none;
    }
  }
</style>
