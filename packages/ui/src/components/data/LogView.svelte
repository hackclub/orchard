<script lang="ts">
  import Icon from '../icons/Icon.svelte';
  import { ArrowDown, Copy, Download, ScrollText, TriangleAlert, WrapText } from '@lucide/svelte';
  import { untrack } from 'svelte';
  import Bone from '../content/Bone.svelte';
  import EmptyState from '../content/EmptyState.svelte';
  import Spinner from '../content/Spinner.svelte';
  import Button from '../forms/Button.svelte';
  import { appear, vanish } from './chart-motion.svelte';
  import { copyText, saveText } from './clipboard';
  import CopyButton from './CopyButton.svelte';
  import EdgeFade from './EdgeFade.svelte';
  import { Edges } from './edges.svelte';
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
  import { logHost, type LogPanel } from './log-host.svelte';
  import { LogSelection } from './log-selection.svelte';
  import { LogWindow } from './log-window.svelte';
  import LogMarks from './LogMarks.svelte';
  import LogRow from './LogRow.svelte';
  import { pop } from './motion';
  import type { LogAction, LogFilters, LogViewerProps } from './types';

  let {
    lines,
    label = 'Logs',
    toolbar = true,
    precise = false,
    formatTime = undefined,
    formatText = undefined,
    notice = undefined,
    wrap = $bindable(true),
    following = $bindable(true),
    filters = $bindable({}),
    onfilter = undefined,
    loading = false,
    error = null,
    loadingEarlier = false,
    onretry = undefined,
    atStart = false,
    onloadearlier = undefined,
    onexport = undefined,
    filename = 'logs',
    sourceLabel = 'Source',
    caption = undefined,
    empty = undefined,
    emptyTitle = 'No output yet',
    cut = undefined,
    class: className = ''
  }: Omit<LogViewerProps, 'height' | 'framed' | 'expanded' | 'expandable'> & {
    emptyTitle?: string;
    cut?: string;
  } = $props();

  const PILL_ROOM = 48;

  const host = logHost();
  const edges = new Edges();

  let root = $state<HTMLElement>();
  let field = $state<HTMLInputElement>();
  let current = $state<string | number | null>(null);
  let unseen = $state(false);
  let gutter = $state(0);
  let timer: ReturnType<typeof setTimeout> | undefined;
  let asked = false;
  let count = -1;
  let tail: string | number | undefined;

  const applied = $derived<LogFilters>({ ...NO_FILTERS, ...filters });
  const save = () => saveText(plainText(visible), `${filename}.log`);
  const filtering = $derived(isFiltering(applied));
  const onlyQuery = $derived(filtering && !isFiltering({ ...applied, query: '' }));
  const visible = $derived(filterLines(lines, applied, formatText));
  const match = $derived(matcher(applied.query));

  const view = new LogWindow({
    lines: () => visible,
    wrap: () => wrap,
    covered: () => (pill ? PILL_ROOM : 0),
    following: { get: () => following, set: (on) => (following = on) }
  });
  const selection = new LogSelection(() => visible, view);
  let placed = $state(false);
  $effect(() => {
    if (placed || !view.viewport) return;
    const frame = requestAnimationFrame(() => (placed = true));
    return () => cancelAnimationFrame(frame);
  });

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
  const stampWidth = $derived.by(() => {
    if (!formatTime) return precise ? 12 : 8;
    let most = 0;
    for (const { time } of lines) if (time != null) most = Math.max(most, formatTime(time).length);
    return most;
  });
  const pill = $derived(notice ?? host?.notice);
  const longest = $derived(
    wrap
      ? 0
      : visible.reduce(
          (most, { text }) =>
            Math.max(most, stripAnsi(formatText ? formatText(text) : text).length),
          0
        )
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

  const actions = $derived<LogAction[]>([
    {
      id: 'wrap',
      icon: WrapText,
      label: 'Wrap lines',
      pressed: wrap,
      onclick: () => (wrap = !wrap)
    },
    {
      id: 'copy',
      icon: Copy,
      label: 'Copy lines shown',
      disabled: !visible.length,
      copy: () => plainText(visible)
    },
    {
      id: 'download',
      icon: Download,
      label: 'Download',
      disabled: !visible.length && !onexport,
      ...(onexport
        ? {
            items: [
              { label: 'Lines shown', disabled: !visible.length, onclick: save },
              { label: 'Every matching line', onclick: () => onexport('text') },
              { label: 'Every matching line, as NDJSON', onclick: () => onexport('ndjson') }
            ]
          }
        : { onclick: save })
    }
  ]);

  const panel: LogPanel = {
    get toolbar() {
      return toolbar;
    },
    get filters() {
      return applied;
    },
    get shown() {
      return visible.length;
    },
    get total() {
      return lines.length;
    },
    get scrolled() {
      return view.top > 1 && visible.length > 0;
    },
    get sources() {
      return facts.sources;
    },
    get sourceLabel() {
      return sourceLabel;
    },
    get timed() {
      return facts.times;
    },
    get caption() {
      return caption;
    },
    get actions() {
      return actions;
    },
    get field() {
      return field;
    },
    set field(next) {
      field = next;
    },
    change
  };

  $effect.pre(() => host?.view(panel));

  $effect.pre(() => {
    view.inset = host?.inset ?? 0;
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

  $effect(() => {
    const el = host?.element ?? root;
    el?.addEventListener('keydown', keydown);
    return () => el?.removeEventListener('keydown', keydown);
  });

  const LINES = ['46%', '62%', '38%', '55%', '70%', '42%', '58%', '34%'];
</script>

<div
  bind:this={root}
  class="log {className}"
  class:log--nowrap={!wrap}
  class:log--dragging={selection.dragging}
  data-log-view
>
  <span class="probe" aria-hidden="true" {@attach view.probe}>0000000000</span>
  {#if visible.length}
    <div class="frame">
      <div
        bind:this={view.scroller}
        bind:clientHeight={view.viewport}
        class="scroll"
        style:padding-bottom="{view.foot}px"
        role="log"
        aria-live="off"
        aria-label={label}
        onscroll={scrolled}
        onwheel={view.onwheel}
        onpointerdown={view.halt}
        {@attach focusable}
        {@attach edges.watch}
        {@attach selection.press}
        {@attach (el) => {
          void view.viewport;
          gutter = el.offsetWidth - el.clientWidth;
        }}
      >
        <div class="head" bind:offsetHeight={view.head}>
          {#if loadingEarlier}
            <div class="edge"><Spinner size={12} /> Loading earlier lines</div>
          {:else if cut || atStart}
            <div class="edge">{cut ?? 'Start of logs'}</div>
          {/if}
        </div>
        <div
          class="body"
          bind:this={view.body}
          style:height={view.viewport ? `${view.total}px` : undefined}
          style:min-height={view.viewport ? undefined : `${view.total}px`}
          style:min-width={wrap
            ? undefined
            : `${view.textLeft + Math.ceil(longest * view.charWidth) + 24}px`}
        >
          <div
            class="rows"
            class:rows--placed={placed}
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
                times={facts.times}
                {precise}
                {formatTime}
                {formatText}
                {stampWidth}
                numbers={facts.numbers}
                sources={sourceWidth}
              />
            {/each}
          </div>
        </div>
      </div>
      {#if !wrap}<EdgeFade {edges} />{/if}
      <LogMarks lines={visible} {view} right={gutter} go={goTo} />
    </div>
    {#if error}
      <p class="problem" role="alert" in:appear out:vanish>
        <Icon icon={TriangleAlert} text="footnote" />{error}
      </p>
    {/if}
  {:else}
    <div class="blank">
      {#if filtering && lines.length}
        <EmptyState
          kind="filtered"
          title={applied.query.trim()
            ? `No lines match “${applied.query.trim()}”`
            : 'No lines match'}
          clearLabel={onlyQuery ? 'Clear search' : undefined}
          onclear={() => change(NO_FILTERS)}
        />
      {:else if error}
        <EmptyState kind="error" title="Couldn't load logs" description={error} {onretry} />
      {:else if loading}
        <div class="waiting" data-allow-clip>
          <span class="spoken" role="status">Loading logs</span>
          {#each LINES as width, i (i)}
            <div class="bones">
              <Bone
                width="4.5rem"
                height="0.5625rem"
                radius="var(--radius-pill)"
                shape="round"
                class="shrink-0"
              />
              <Bone {width} height="0.5625rem" radius="var(--radius-pill)" shape="round" />
            </div>
          {/each}
        </div>
      {:else if empty}
        {@render empty()}
      {:else}
        <EmptyState title={emptyTitle}>
          {#snippet icon()}<Icon icon={ScrollText} />{/snippet}
        </EmptyState>
      {/if}
    </div>
  {/if}
  <div class="float">
    {#if visible.length && selection.count && !selection.dragging}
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
    {:else if visible.length && unseen}
      <div class="island island--single" data-material="regular" transition:pop>
        <Button variant="ghost" size="sm" icon={ArrowDown} onclick={showLatest}>New lines</Button>
      </div>
    {/if}
    {#if pill}<div class="island island--notice notice" role="status" transition:pop>
        {@render pill()}
      </div>{/if}
  </div>
</div>

<style>
  .log {
    --log-row: var(--code-line);
    position: relative;
    display: flex;
    flex: 1 1 auto;
    flex-direction: column;
    width: 100%;
    min-width: 0;
    min-height: 0;
    color: var(--console-text);
    font-size: var(--text-callout);
  }
  .probe,
  .rows {
    font-family: var(--font-mono);
    font-size: var(--code-size);
    font-weight: var(--weight-regular);
    line-height: var(--log-row);
    font-variant-ligatures: none;
    font-variant-numeric: tabular-nums;
  }
  .probe {
    position: absolute;
    visibility: hidden;
    pointer-events: none;
  }
  .frame {
    position: relative;
    display: flex;
    flex: 1 1 auto;
    flex-direction: column;
    min-height: 0;
    border-radius: var(--log-r);
    corner-shape: var(--corner);
  }
  .scroll {
    flex: 1 1 auto;
    min-height: 0;
    overflow: auto;
    scroll-padding-top: var(--log-bar);
    overflow-anchor: none;
    overscroll-behavior: contain;
    border-radius: inherit;
    corner-shape: inherit;
    --scroll-thumb: color-mix(in oklab, var(--console-strong) 22%, transparent);
  }
  .scroll:focus-visible,
  .frame:has(.scroll:focus-visible)::after {
    outline: var(--focus-ring-width) solid var(--focus-ring-color);
    outline-offset: calc(var(--focus-ring-width) * -1);
  }
  .frame:has(.scroll:focus-visible)::after {
    position: absolute;
    inset: 0;
    z-index: 3;
    border-radius: inherit;
    corner-shape: inherit;
    content: '';
    pointer-events: none;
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
  .rows:not(.rows--placed) {
    position: relative;
    visibility: hidden;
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
    z-index: 1;
    display: flex;
    flex-direction: column;
    align-items: center;
    gap: var(--space-2);
    pointer-events: none;
  }
  .island {
    --island-r: var(--radius-control-lg);
    --island-gap: var(--space-1);
    --radius-control-sm: calc(var(--island-r) - var(--island-gap));
    position: relative;
    display: flex;
    align-items: center;
    gap: var(--space-1);
    padding: var(--island-gap) var(--island-gap) var(--island-gap) var(--space-3);
    border-radius: var(--island-r);
    corner-shape: var(--corner-capsule);
    box-shadow: var(--shadow-floating);
    --text-default: var(--material-text);
    --text-muted: var(--material-text-muted);
    pointer-events: auto;
  }
  .island--single {
    padding-left: var(--island-gap);
  }
  .island--notice {
    max-width: 100%;
    min-height: calc(var(--control-sm) + var(--island-gap) * 2);
    box-sizing: border-box;
    background: var(--bg-surface);
    color: var(--text-default);
    font-size: var(--text-footnote);
    font-weight: var(--weight-medium);
    white-space: nowrap;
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
    padding: var(--space-3) var(--inset-card);
    border-top: 1px solid var(--border-default);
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
  .blank:has(> .waiting) {
    grid-template-rows: minmax(0, 1fr);
  }
  .blank :global(.empty) {
    padding-block: var(--space-1);
  }
  .spoken {
    position: absolute;
    width: 1px;
    height: 1px;
    overflow: hidden;
    clip-path: inset(50%);
    white-space: nowrap;
  }
  .waiting {
    align-self: stretch;
    width: 100%;
    contain: size;
    contain-intrinsic-block-size: calc(var(--log-row) * 8);
    overflow: hidden;
  }
  .bones {
    display: flex;
    align-items: center;
    gap: var(--space-3);
    height: var(--log-row);
    padding: 0 var(--space-6) 0 var(--inset-card);
  }
  :global(.surface:not(.surface--framed)) .bones {
    padding-left: 0;
  }
</style>
