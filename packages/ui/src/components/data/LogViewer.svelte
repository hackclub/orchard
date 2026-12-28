<script lang="ts">
  import { ArrowDown, Download, TriangleAlert, WrapText } from 'lucide-svelte';
  import { untrack } from 'svelte';
  import EmptyState from '../content/EmptyState.svelte';
  import Spinner from '../content/Spinner.svelte';
  import Button from '../forms/Button.svelte';
  import IconButton from '../forms/IconButton.svelte';
  import Menu from '../overlays/Menu.svelte';
  import MenuItem from '../overlays/MenuItem.svelte';
  import { copyText, saveText } from './clipboard';
  import CopyButton from './CopyButton.svelte';
  import { focusable } from './focusable';
  import {
    filterLines,
    isFiltering,
    lineLevel,
    matcher,
    NO_FILTERS,
    plainText,
    stripAnsi
  } from './log';
  import { LogSelection } from './log-selection.svelte';
  import { LogWindow } from './log-window.svelte';
  import LogFilterBar from './LogFilterBar.svelte';
  import LogMarks from './LogMarks.svelte';
  import LogRow from './LogRow.svelte';
  import { appear, vanish } from './chart-motion.svelte';
  import { pop } from './motion';
  import type { LogFilters, LogViewerProps } from './types';

  let {
    lines,
    label = 'Logs',
    height = '24rem',
    toolbar = true,
    framed = true,
    precise = false,
    wrap = $bindable(true),
    following = $bindable(true),
    filters = $bindable({}),
    onfilter = undefined,
    loading = false,
    error = null,
    loadingEarlier = false,
    atStart = false,
    onloadearlier = undefined,
    onexport = undefined,
    filename = 'logs',
    sourceLabel = 'Source',
    caption = undefined,
    empty = undefined,
    class: className = ''
  }: LogViewerProps = $props();

  let root = $state<HTMLElement>();
  let field = $state<HTMLInputElement>();
  let current = $state<string | number | null>(null);
  let unseen = $state(false);
  let gutter = $state(0);
  let barHeight = $state(0);
  let timer: ReturnType<typeof setTimeout> | undefined;
  let asked = false;
  let count = -1;
  let tail: string | number | undefined;

  const applied = $derived<LogFilters>({ ...NO_FILTERS, ...filters });
  const filtering = $derived(isFiltering(applied));
  const visible = $derived(filterLines(lines, applied));
  const match = $derived(matcher(applied.query));

  const view = new LogWindow({
    lines: () => visible,
    wrap: () => wrap,
    following: { get: () => following, set: (on) => (following = on) }
  });
  const selection = new LogSelection(() => visible, view);

  const facts = $derived.by(() => {
    const sources = new Set<string>();
    let levels = false;
    let times = false;
    let numbers = 0;
    for (const line of lines) {
      if (line.source) sources.add(line.source);
      if (line.time != null) times = true;
      if (line.number !== undefined) numbers = Math.max(numbers, String(line.number).length);
      levels ||= !!lineLevel(line);
    }
    return { sources: [...sources], levels, times, numbers };
  });
  const sourceWidth = $derived(
    facts.sources.length > 1
      ? Math.min(16, Math.max(...facts.sources.map((source) => source.length)))
      : 0
  );
  const longest = $derived(
    wrap ? 0 : visible.reduce((most, line) => Math.max(most, stripAnsi(line.text).length), 0)
  );
  const rows = $derived(visible.slice(view.start, view.end));

  function change(next: Partial<LogFilters>) {
    filters = { ...applied, ...next };
    current = null;
    selection.clear();
    if (!onfilter) return;
    clearTimeout(timer);
    timer = setTimeout(() => onfilter({ ...NO_FILTERS, ...filters }), 300);
  }

  const over = $derived(toolbar && framed);

  $effect.pre(() => {
    view.inset = over ? barHeight : 0;
  });

  $effect(() => () => clearTimeout(timer));

  $effect(() => {
    if (selection.count) following = false;
  });

  $effect(() => {
    const size = visible.length;
    const last = visible[size - 1]?.id;
    const grew = count >= 0 && size > count && last !== tail;
    count = size;
    tail = last;
    if (grew && !untrack(() => following)) unseen = true;
  });

  $effect(() => {
    if (following) unseen = false;
  });

  async function scrolled() {
    view.onscroll();
    if (!onloadearlier || asked || loadingEarlier || atStart || view.top > 80) return;
    asked = true;
    try {
      await onloadearlier();
    } finally {
      asked = false;
    }
  }

  function showLatest() {
    selection.clear();
    unseen = false;
    view.latest();
  }

  function goTo(index: number) {
    current = visible[index].id;
    view.reveal(index);
  }

  function nextError(by: 1 | -1) {
    const at = current === null ? undefined : view.positions.get(current);
    const size = visible.length;
    const top = view.indexAt(view.top + view.inset - view.head);
    let index = at ?? (by === 1 ? top - 1 : top);
    for (let i = 0; i < size; i++) {
      index = (index + by + size) % size;
      if (lineLevel(visible[index]) === 'error') return goTo(index);
    }
  }

  function keydown(event: KeyboardEvent) {
    const typing = (event.target as HTMLElement).closest('input, select, textarea');
    const key = event.key.toLowerCase();
    if (event.metaKey || event.ctrlKey) {
      if (key === 'f' && field) {
        event.preventDefault();
        field.focus();
        field.select();
      } else if (typing) return;
      else if (key === 'a' && visible.length) {
        event.preventDefault();
        selection.all();
      } else if (key === 'c' && selection.count && document.getSelection()?.isCollapsed !== false) {
        event.preventDefault();
        void copyText(plainText(selection.lines));
      }
      return;
    }
    if (event.target !== view.scroller) return;
    if (event.key === 'Escape' && selection.count) {
      event.stopPropagation();
      selection.clear();
    } else if (event.shiftKey && (event.key === 'ArrowDown' || event.key === 'ArrowUp')) {
      event.preventDefault();
      selection.step(event.key === 'ArrowDown' ? 1 : -1);
    } else if (key === 'e' && !event.altKey) {
      event.preventDefault();
      nextError(event.shiftKey ? -1 : 1);
    }
  }

  function keys(el: HTMLElement) {
    el.addEventListener('keydown', keydown);
    return () => el.removeEventListener('keydown', keydown);
  }

  const save = () => saveText(plainText(visible), `${filename}.log`);
</script>

<div
  bind:this={root}
  class="log {className}"
  class:log--framed={framed}
  class:log--nowrap={!wrap}
  class:log--dragging={selection.dragging}
  style:height
  style:--log-bar="{over ? barHeight : 0}px"
  {@attach keys}
>
  <span class="probe" aria-hidden="true" {@attach view.probe}>0000000000</span>
  {#if toolbar}
    <div
      class="toolbar"
      data-material={framed ? 'regular' : undefined}
      bind:offsetHeight={barHeight}
    >
      <LogFilterBar
        bind:field
        filters={applied}
        {change}
        shown={visible.length}
        total={lines.length}
        sources={facts.sources}
        {sourceLabel}
        timed={facts.times}
      />
      {#if caption}<span class="caption">{caption}</span>{/if}
      <div class="actions">
        <IconButton
          icon={WrapText}
          label="Wrap lines"
          class={wrap ? 'log-on' : ''}
          aria-pressed={wrap}
          onclick={() => (wrap = !wrap)}
        />
        <CopyButton
          size="md"
          label="Copy lines shown"
          disabled={!visible.length}
          text={() => plainText(visible)}
        />
        {#if onexport}
          <Menu placement="bottom-end" label="Download">
            {#snippet trigger(attrs)}<IconButton
                {...attrs}
                icon={Download}
                label="Download"
              />{/snippet}
            <MenuItem disabled={!visible.length} onclick={save}>Lines shown</MenuItem>
            <MenuItem onclick={() => onexport('text')}>Every matching line</MenuItem>
            <MenuItem onclick={() => onexport('ndjson')}>Every matching line, as NDJSON</MenuItem>
          </Menu>
        {:else}
          <IconButton icon={Download} label="Download" disabled={!visible.length} onclick={save} />
        {/if}
      </div>
    </div>
  {/if}

  {#if visible.length}
    <div class="frame">
      <div
        bind:this={view.scroller}
        bind:clientHeight={view.viewport}
        class="scroll"
        role="log"
        aria-live="off"
        aria-label={label}
        onscroll={scrolled}
        onwheel={view.onwheel}
        onpointerdown={view.halt}
        {@attach focusable}
        {@attach selection.press}
        {@attach (el) => {
          void view.viewport;
          gutter = el.offsetWidth - el.clientWidth;
        }}
      >
        <div class="head" bind:offsetHeight={view.head}>
          {#if loadingEarlier}
            <div class="edge"><Spinner size={12} /> Loading earlier lines</div>
          {:else if atStart}
            <div class="edge">Start of logs</div>
          {/if}
        </div>
        <div
          class="body"
          bind:this={view.body}
          style:min-width={wrap
            ? undefined
            : `${view.textLeft + Math.ceil(longest * view.charWidth) + 24}px`}
        >
          <div
            class="rows"
            style:transform="translateY({view.before}px)"
            {@attach view.watch}
            {@attach selection.watch}
          >
            {#each rows as line, i (view.start + i)}
              {@const index = view.start + i}
              <LogRow
                {line}
                {index}
                {match}
                selected={index >= selection.from && index <= selection.to}
                current={line.id === current}
                levels={facts.levels}
                times={facts.times}
                {precise}
                numbers={facts.numbers}
                sources={sourceWidth}
              />
            {/each}
          </div>
        </div>
      </div>
      <LogMarks lines={visible} {view} right={gutter} go={goTo} />
      <div class="float">
        {#if selection.count && !selection.dragging}
          <div
            class="island"
            data-material="regular"
            role="toolbar"
            tabindex="-1"
            aria-label="Selected lines"
            transition:pop
            onmousedown={(event) => event.preventDefault()}
          >
            <span class="picked"
              >{selection.count.toLocaleString()} {selection.count === 1 ? 'line' : 'lines'}</span
            >
            <CopyButton caption="Copy" text={() => plainText(selection.lines)} />
            <Button
              variant="ghost"
              size="sm"
              icon={Download}
              onclick={() =>
                saveText(plainText(selection.lines), `${filename}-${selection.count}-lines.log`)}
              >Download</Button
            >
          </div>
        {:else if unseen}
          <div class="island island--single" data-material="regular" transition:pop>
            <Button variant="ghost" size="sm" icon={ArrowDown} onclick={showLatest}
              >New lines</Button
            >
          </div>
        {/if}
      </div>
    </div>
    {#if error}
      <p class="problem" role="alert" in:appear out:vanish>
        <TriangleAlert size={14} aria-hidden="true" />{error}
      </p>
    {/if}
  {:else}
    <div class="blank">
      {#if filtering && lines.length}
        <EmptyState
          title={applied.query.trim()
            ? `No lines match "${applied.query.trim()}"`
            : 'No lines match'}
        >
          <Button onclick={() => change(NO_FILTERS)}>Clear filters</Button>
        </EmptyState>
      {:else if error}
        <p class="problem" role="alert"><TriangleAlert size={14} aria-hidden="true" />{error}</p>
      {:else if loading}
        <div class="edge"><Spinner size={14} /> Loading logs</div>
      {:else if empty}
        {@render empty()}
      {:else}
        <EmptyState title="No output yet" />
      {/if}
    </div>
  {/if}
</div>

<style>
  .log {
    --log-row: 1.125rem;
    --log-r: 0px;
    container: log / inline-size;
    position: relative;
    display: flex;
    flex-direction: column;
    width: 100%;
    min-width: 0;
    min-height: 0;
    max-height: 100dvh;
    color: var(--console-text);
    font-size: var(--text-callout);
  }
  .log--framed {
    --log-r: calc(var(--radius-card) * var(--corner-scale));
    overflow: clip;
    border-radius: var(--log-r);
    corner-shape: var(--corner);
    background: var(--console-bg);
  }
  .log--framed::after {
    position: absolute;
    inset: 0;
    z-index: 2;
    border-radius: inherit;
    corner-shape: inherit;
    box-shadow: inset 0 0 0 1px var(--console-edge);
    content: '';
    pointer-events: none;
  }
  .probe,
  .rows {
    font-family: var(--font-mono);
    font-size: var(--text-caption);
    line-height: var(--log-row);
    font-variant-ligatures: none;
    font-variant-numeric: tabular-nums;
  }
  .probe {
    position: absolute;
    visibility: hidden;
    pointer-events: none;
  }
  .toolbar {
    display: flex;
    flex-shrink: 0;
    flex-wrap: wrap;
    align-items: center;
    gap: var(--space-1) var(--gap-control);
    padding-bottom: var(--space-2);
  }
  .log--framed .toolbar {
    position: absolute;
    inset: 0 0 auto;
    z-index: 1;
    padding: var(--space-1);
    border-width: 0 0 1px;
    border-radius: var(--log-r) var(--log-r) 0 0;
    corner-shape: var(--corner);
    --text-default: var(--material-text);
    --text-muted: var(--material-text-muted);
    --radius-control: calc(var(--radius-card) - var(--space-1));
  }
  .actions {
    display: flex;
    align-items: center;
    gap: var(--space-1);
    margin-left: auto;
  }
  .actions :global(.log-on) {
    background: var(--console-hover);
    color: var(--text-default);
  }
  .caption {
    min-width: 0;
    overflow-x: clip;
    color: var(--text-muted);
    font-size: var(--text-caption);
    text-overflow: ellipsis;
    white-space: nowrap;
  }
  .frame {
    position: relative;
    flex: 1;
    min-height: 0;
  }
  .scroll {
    height: 100%;
    padding-bottom: var(--space-2);
    overflow: auto;
    scroll-padding-top: var(--log-bar);
    overflow-anchor: none;
    overscroll-behavior: contain;
    border-radius: 0 0 var(--log-r) var(--log-r);
    corner-shape: var(--corner);
    scrollbar-width: thin;
    scrollbar-color: color-mix(in oklab, var(--console-strong) 22%, transparent) transparent;
  }
  .scroll:focus-visible {
    outline: var(--focus-ring-width) solid var(--focus-ring-color);
    outline-offset: calc(var(--focus-ring-width) * -1);
  }
  .head,
  .body,
  .rows {
    transition-property: none;
  }
  .head {
    padding-top: calc(var(--log-bar) + var(--space-2));
  }
  .body {
    position: relative;
    min-width: 100%;
  }
  .rows {
    position: absolute;
    top: 0;
    left: 0;
    width: 100%;
  }
  .log--dragging .rows {
    user-select: none;
  }
  .edge {
    display: flex;
    align-items: center;
    justify-content: center;
    gap: var(--gap-related);
    padding: var(--space-2) var(--space-3);
    color: var(--text-muted);
    font-size: var(--text-caption);
    line-height: var(--lh-caption);
  }
  .float {
    position: absolute;
    right: var(--space-4);
    bottom: var(--space-3);
    left: var(--space-4);
    display: grid;
    justify-items: center;
    pointer-events: none;
  }
  .island {
    --island-r: var(--radius-control-lg);
    --island-gap: var(--space-1);
    --radius-control-sm: calc(var(--island-r) - var(--island-gap));
    position: relative;
    display: flex;
    grid-area: 1 / 1;
    align-items: center;
    gap: var(--space-1);
    padding: var(--island-gap) var(--island-gap) var(--island-gap) var(--space-3);
    border-radius: calc(var(--island-r) * var(--corner-scale));
    corner-shape: var(--corner);
    box-shadow: var(--shadow-floating);
    --text-default: var(--material-text);
    --text-muted: var(--material-text-muted);
    pointer-events: auto;
  }
  .island--single {
    padding-left: var(--island-gap);
  }
  .picked {
    padding-right: var(--space-1);
    color: var(--material-text-muted);
    font-variant-numeric: tabular-nums;
    --rond: var(--rond-data);
    white-space: nowrap;
  }
  .problem {
    display: flex;
    flex-shrink: 0;
    align-items: center;
    gap: var(--gap-related);
    margin: 0;
    padding: var(--space-2) var(--space-3);
    border-top: 1px solid var(--console-edge);
    color: var(--status-error);
    overflow-wrap: anywhere;
  }
  .problem > :global(svg) {
    flex-shrink: 0;
  }
  .blank {
    display: grid;
    flex: 1;
    place-items: center;
    min-height: 0;
    padding-top: var(--log-bar);
    overflow: auto;
  }
  .blank .problem {
    border: 0;
  }
  @container log (width < 28rem) {
    .caption {
      flex-basis: 100%;
      order: 1;
      padding-left: var(--space-2);
    }
  }
</style>
