<script lang="ts" generics="T">
  import Icon from '../icons/Icon.svelte';
  import { ChevronUp } from '@lucide/svelte';
  import { untrack } from 'svelte';
  import { arrive, depart, group, motionLevel, reflow, shared } from '../../motion/index';
  import { EASE, FADE, tempo } from '../../tokens/springs';
  import type { TableColumn, TableProps } from '../../contracts';
  import '../content/shape.css';
  import Bone from '../content/Bone.svelte';
  import Bones from '../content/Bones.svelte';
  import { tracing, type Trace } from '../content/trace';
  import { hideHint, isTruncated, showHint } from './hint';
  import { partKey } from './part';
  import { ariaSort, cellValue, nextSort, sortRows } from './sort';
  import {
    WINDOW_FROM,
    firstSpan,
    onlyOnce,
    placeRows,
    rowKeeper,
    rowTops,
    visibleSpan
  } from './window';

  let {
    columns,
    rows,
    cell,
    row,
    rowKey,
    rowHref,
    onRowClick,
    rowActive,
    rowLabel,
    rowSelected,
    onRowContextMenu,
    sort = $bindable(null),
    onsort,
    actions,
    actionsLabel = 'Actions',
    loading = false,
    sample = undefined,
    loadingRows = 5,
    empty,
    emptyText = 'Nothing here yet',
    maxHeight,
    dense = false,
    compact = false,
    inset = true,
    columnMin,
    label,
    class: className
  }: TableProps<T> = $props();

  const SKELETON = ['62%', '44%', '78%', '52%', '70%'];

  const least = $derived(columnMin ?? '7rem');
  const STEPS = ['sm', 'md', 'lg'] as const;
  const stepped = $derived(columns.some((c) => c.from));
  const tracks = (shown: TableColumn<T>[]) =>
    [
      ...shown.map((c) => c.width ?? (c.numeric ? 'max-content' : `minmax(${least}, 1fr)`)),
      ...(actions ? ['max-content'] : [])
    ].join(' ');
  const template = $derived(tracks(columns));
  const templates = $derived(
    [undefined, ...STEPS].map((step, at) =>
      tracks(columns.filter((c) => !c.from || (step && STEPS.indexOf(c.from) < at)))
    )
  );
  const hasLabels = $derived(columns.some((c) => c.label));
  const interactive = $derived(!!rowHref || !!onRowClick);
  const isActive = (item: T) => interactive && (rowActive?.(item) ?? true);
  const sorted = $derived(onsort ? rows : sortRows(rows, columns, sort));
  const waiting = $derived(loading && rows.length === 0);
  let traces = $state.raw<Trace[]>();
  const bonesOf = (body: HTMLElement) =>
    body.closest('.frame')?.querySelector<HTMLElement>(':scope > [data-bones]') ?? null;

  const nameOf = (item: T) => String(cellValue(item, columns[0]) ?? '').trim();
  const travelling = $derived(
    rowHref && columns.length ? onlyOnce(sorted.map(nameOf)) : new Set<string>()
  );

  const keyed = rowKeeper();
  const keys = $derived(rowKey ? sorted.map(rowKey) : keyed(sorted));
  const windowed = $derived(!!maxHeight && sorted.length >= WINDOW_FROM);
  const uneven = new Map<unknown, number>();
  let view = $state({ top: 0, height: 0, row: 0, measured: 0 });
  let held = $state<number[]>([]);
  let focused = $state.raw<{ key: unknown }>();
  const tops = $derived.by(() => {
    if (!windowed) return [0];
    void view.measured;
    return rowTops(sorted.length, (i) => uneven.get(keys[i]) ?? view.row);
  });
  const span = $derived(
    !windowed
      ? { start: 0, end: sorted.length }
      : view.row
        ? visibleSpan(view.top, view.height, tops)
        : firstSpan(sorted.length)
  );
  const drawn = $derived(
    windowed
      ? placeRows(span, tops, focused ? keys.indexOf(focused.key) : -1)
      : sorted.map((_, index) => ({ index, before: 0 }))
  );
  const after = $derived(
    windowed ? tops[sorted.length] - tops[(drawn.at(-1)?.index ?? -1) + 1] : 0
  );
  const steady = $derived(
    windowed && !stepped && held.length
      ? [
          ...columns.map((c) => c.width ?? (c.numeric ? 'max-content' : `minmax(${least}, 1fr)`)),
          ...(actions ? ['max-content'] : [])
        ]
          .map((track, i) =>
            track === 'max-content' && held[i] ? `minmax(${held[i]}px, max-content)` : track
          )
          .join(' ')
      : template
  );

  let over: HTMLElement | null = null;
  let tipped: HTMLElement | null = null;
  let still = $state(false);

  const typing = () =>
    typeof document !== 'undefined' &&
    !!document.activeElement?.matches('input, textarea, [contenteditable="true"]');

  let count = 0;
  $effect.pre(() => {
    const next = sorted.length;
    const long = Math.max(count, next) >= WINDOW_FROM;
    count = next;
    untrack(() => (still = long || typing()));
  });

  const shape = $derived(columns.map((column) => column.id).join());
  $effect.pre(() => {
    void shape;
    untrack(() => (held = []));
  });

  const quiet = () => ({ duration: 0 });
  const come = (node: HTMLElement) => (still ? quiet() : arrive(node));
  const go = (node: HTMLElement) => (still ? quiet() : depart(node));

  function appear(body: HTMLElement) {
    let was = waiting;
    $effect(() => {
      const now = waiting;
      if (was && !now && motionLevel() !== 'off')
        for (const line of [...body.children].slice(0, 40))
          line.animate({ opacity: [0, 1] }, { duration: FADE.in * tempo(), easing: EASE.out });
      was = now;
    });
  }

  function toggle(column: TableColumn<T>) {
    const next = nextSort(sort, column);
    sort = next;
    onsort?.(next);
  }

  function pointAt(next: HTMLElement | null) {
    if (next === tipped) return;
    tipped?.dispatchEvent(new PointerEvent('pointerleave', { pointerType: 'mouse' }));
    tipped = next;
    tipped?.dispatchEvent(new PointerEvent('pointerenter', { pointerType: 'mouse' }));
  }

  function onpointermove(event: PointerEvent) {
    if (event.pointerType === 'touch') return;
    const body = event.currentTarget as HTMLElement;
    const under = document
      .elementsFromPoint(event.clientX, event.clientY)
      .filter((el): el is HTMLElement => el instanceof HTMLElement && body.contains(el));
    const covered = under[0]?.matches('.hit') && under.find((el) => el.matches('.td [data-tip]'));
    pointAt(covered || null);
    const clipped = under.find(
      (el) =>
        !el.title &&
        !el.closest('[data-tip]') &&
        getComputedStyle(el).textOverflow === 'ellipsis' &&
        isTruncated(el)
    );
    if (clipped === (over ?? undefined)) return;
    if (over) hideHint(over);
    over = clipped ?? null;
    if (clipped) showHint(clipped, clipped.textContent?.trim());
  }

  function letGo() {
    pointAt(null);
    if (over) hideHint(over);
    over = null;
  }

  function onfocusin(event: FocusEvent) {
    const on = event.target as HTMLElement;
    const row = on.matches('.hit:focus-visible');
    const text = row ? on.parentElement?.querySelector<HTMLElement>('.text') : on;
    if (!text?.matches('.text') || !isTruncated(text)) return;
    over = text;
    showHint(text, text.textContent?.trim(), 'top', 0);
  }

  function onfocusout(event: FocusEvent) {
    letGo();
    const body = event.currentTarget as HTMLElement;
    if (!body.contains(event.relatedTarget as Node | null) && document.hasFocus())
      focused = undefined;
  }

  function box(node: HTMLElement) {
    const scrolled = () => {
      node.toggleAttribute('data-scrolled', node.scrollTop > 1);
      if (maxHeight) view.top = node.scrollTop;
    };
    let wide = 0;
    const weigh = () => {
      const lines = [
        ...node.querySelectorAll<HTMLElement>(
          ':scope > .tbl > .tbody > .tr--row:not([data-leaving])'
        )
      ];
      if (!lines.length || lines.length !== drawn.length) return;
      let changed = false;
      if (node.clientWidth !== wide) {
        wide = node.clientWidth;
        changed = uneven.size > 0;
        uneven.clear();
      }
      const heights = lines.map((line) => line.offsetHeight);
      const first = heights[0];
      if (!first) return;
      const even = heights.every((height) => Math.abs(height - first) <= 1);
      if (even && Math.abs(view.row - first) > 1 && !uneven.size) view.row = first;
      else if (!view.row)
        view.row = heights.reduce((sum, height) => sum + height, 0) / heights.length;
      heights.forEach((height, i) => {
        const key = keys[drawn[i].index];
        if (Math.abs((uneven.get(key) ?? view.row) - height) <= 1) return;
        uneven.set(key, height);
        changed = true;
      });
      if (changed) view.measured++;
    };
    const fit = () => {
      const table = node.firstElementChild as HTMLElement;
      const tracks = getComputedStyle(table).gridTemplateColumns;
      node.style.setProperty('--tracks', tracks);
      if (!maxHeight) return;
      weigh();
      view.height = node.clientHeight;
      view.top = node.scrollTop;
      if (!windowed) return;
      const widths = tracks.split(' ').map((track) => Math.ceil(parseFloat(track)) || 0);
      if (widths.some((width, i) => width > (held[i] ?? 0) + 1))
        held = widths.map((width, i) => Math.max(width, held[i] ?? 0));
    };
    const measure = () => {
      untrack(fit);
      const texts = [...node.querySelectorAll<HTMLElement>('.text:not(.hit ~ *)')];
      const cut = texts.filter(isTruncated);
      node.style.setProperty('--frame-w', `${node.clientWidth}px`);
      const scrolls =
        node.scrollWidth > node.clientWidth + 1 || node.scrollHeight > node.clientHeight + 1;
      if (scrolls && !node.querySelector('a[href], button, input')) node.tabIndex = 0;
      else node.removeAttribute('tabindex');
      for (const text of texts) {
        if (cut.includes(text)) text.tabIndex = 0;
        else text.removeAttribute('tabindex');
      }
    };
    const sizes = new ResizeObserver(measure);
    sizes.observe(node);
    sizes.observe(node.firstElementChild!);
    const content = new MutationObserver(measure);
    content.observe(node, { childList: true, characterData: true, subtree: true });
    node.addEventListener('scroll', scrolled, { passive: true });
    return () => {
      node.removeEventListener('scroll', scrolled);
      sizes.disconnect();
      content.disconnect();
    };
  }
</script>

{#snippet cells(item: T, i: number)}
  {#if row}
    {@render row(item, i)}
  {:else}
    {#each columns as col, c (col.id)}
      <td
        class="td"
        class:cell--end={col.align === 'end'}
        class:cell--num={col.numeric}
        data-from={col.from}
      >
        {#if c === 0 && rowHref && isActive(item)}
          <a
            class="hit"
            href={rowHref(item)}
            aria-label={rowLabel?.(item) ?? String(cellValue(item, col) ?? 'Open row')}
          ></a>
        {:else if c === 0 && onRowClick && isActive(item)}
          <button
            type="button"
            class="hit"
            aria-label={rowLabel?.(item) ?? String(cellValue(item, col) ?? 'Open row')}
            onclick={() => onRowClick(item)}
          ></button>
        {/if}
        {#if cell}
          {@render cell(item, col, i)}
        {:else}
          <span
            class="text"
            data-allow-clip
            {@attach c === 0 &&
              travelling.has(nameOf(item)) &&
              shared(partKey('title', nameOf(item)))}>{cellValue(item, col) ?? ''}</span
          >
        {/if}
      </td>
    {/each}
  {/if}
  {#if actions}<td class="td td--actions">{@render actions(item, i)}</td>{/if}
{/snippet}

<div
  class={['frame', className]}
  class:frame--inset={inset}
  data-surface={inset ? 'card' : undefined}
  class:frame--dense={dense}
  class:frame--compact={compact}
  class:frame--scroll={!!maxHeight}
  class:frame--stepped={stepped}
  style:max-height={maxHeight}
  role={label ? 'group' : undefined}
  aria-label={label}
  {@attach box}
>
  <table
    class="tbl"
    style:grid-template-columns={stepped ? undefined : steady}
    style:--cols={stepped ? templates[0] : undefined}
    style:--cols-sm={stepped ? templates[1] : undefined}
    style:--cols-md={stepped ? templates[2] : undefined}
    style:--cols-lg={stepped ? templates[3] : undefined}
    aria-label={label}
    aria-busy={loading ? true : undefined}
    aria-rowcount={windowed ? sorted.length + (hasLabels ? 1 : 0) : undefined}
    {@attach group('plate', { rows: '.tr--interactive' })}
  >
    {#if hasLabels}
      <thead class="thead">
        <tr class="tr tr--head">
          {#each columns as col (col.id)}
            <th
              class="th"
              class:cell--end={col.align === 'end' || col.numeric}
              data-from={col.from}
              scope="col"
              aria-sort={ariaSort(sort, col)}
            >
              {#if col.sortable}
                {@const on = sort?.id === col.id}
                <button
                  type="button"
                  class="sorter"
                  class:sorter--on={on}
                  onclick={() => toggle(col)}
                >
                  <span class="th-label">{col.label ?? ''}</span>
                  <span
                    class="chev"
                    class:chev--desc={on && sort?.dir === 'desc'}
                    aria-hidden="true"
                  >
                    <Icon icon={ChevronUp} size={12} strokeWidth={2.5} />
                  </span>
                </button>
              {:else}
                <span class="th-label">{col.label ?? ''}</span>
              {/if}
            </th>
          {/each}
          {#if actions}
            <th class="th th--actions" scope="col"><span class="sr">{actionsLabel}</span></th>
          {/if}
        </tr>
      </thead>
    {/if}
    <tbody
      class="tbody"
      class:tbody--stale={loading && !waiting}
      {onpointermove}
      onpointerleave={letGo}
      onpointerdown={letGo}
      {onfocusin}
      {onfocusout}
      {@attach waiting && !!sample && tracing((found) => (traces = found), bonesOf)}
      {@attach appear}
      {@attach !still && reflow()}
    >
      {#if waiting && sample}
        {#each sample as item, i (i)}
          <tr
            class="tr"
            aria-hidden="true"
            inert
            data-shape={traces ? 'traced' : ''}
            data-allow-clip
          >
            {@render cells(item, i)}
          </tr>
        {/each}
      {:else if waiting}
        {#each { length: loadingRows } as _, i (i)}
          <tr class="tr">
            {#each columns as col, c (col.id)}
              <td
                class="td"
                class:cell--end={col.align === 'end' || col.numeric}
                data-from={col.from}
              >
                {#if i === 0 && c === 0}<span class="sr">Loading</span>{/if}
                <Bone
                  width={col.numeric ? '2.5rem' : SKELETON[(i * 2 + c) % SKELETON.length]}
                  height="0.625rem"
                  radius="var(--radius-pill)"
                  shape="round"
                />
              </td>
            {/each}
            {#if actions}<td class="td"></td>{/if}
          </tr>
        {/each}
      {:else}
        {#each drawn as { index: i, before } (keys[i])}
          {@const item = sorted[i]}
          {#if before > 0}
            <tr class="space" aria-hidden="true" style:height="{before}px"></tr>
          {/if}
          <tr
            class="tr tr--row"
            class:tr--interactive={isActive(item)}
            class:tr--selected={rowSelected?.(item) ?? false}
            aria-selected={rowSelected ? rowSelected(item) : undefined}
            aria-rowindex={windowed ? i + (hasLabels ? 2 : 1) : undefined}
            in:come
            out:go
            onfocusin={() => (focused = { key: keys[i] })}
            oncontextmenu={onRowContextMenu ? (e) => onRowContextMenu(item, e) : undefined}
          >
            {@render cells(item, i)}
          </tr>
        {:else}
          <tr class="tr tr--empty">
            <td class="td td--empty" colspan={columns.length + (actions ? 1 : 0)}>
              {#if empty}{@render empty()}{:else}<span class="empty-text">{emptyText}</span>{/if}
            </td>
          </tr>
        {/each}
        {#if after > 0}
          <tr class="space" aria-hidden="true" style:height="{after}px"></tr>
        {/if}
      {/if}
    </tbody>
  </table>
  {#if waiting && sample}
    <span class="sr" role="status">Loading</span>
    <Bones {traces} />
  {/if}
</div>

<style>
  .frame {
    --row-h: var(--row-table);
    --pad-x: var(--card-pad);
    --hover-inset: 0.375rem;
    position: relative;
    min-width: 0;
    overflow-x: auto;
  }
  .frame--dense {
    --row-h: var(--row-menu);
  }
  .frame--compact {
    --pad-x: var(--card-pad-sm);
    --cell-x: 0.375rem;
  }
  .frame--inset {
    border-radius: calc(var(--section-r, var(--radius-data)) * var(--corner-scale));
    corner-shape: var(--corner);
    background: var(--bg-surface);
    box-shadow: var(--shadow-raised);
    overflow-x: auto;
    overflow-y: clip;
  }
  .frame--scroll {
    overflow-y: auto;
    overscroll-behavior: contain;
  }
  .tbl {
    position: relative;
    isolation: isolate;
    display: grid;
    width: 100%;
    border-collapse: collapse;
    font-size: var(--text-table);
    line-height: var(--lh-table);
    letter-spacing: var(--track-table);
  }
  .tbl > :global([data-group-plate]) {
    background: var(--bg-hover);
    clip-path: inset(0.125rem var(--hover-inset) round var(--radius-row));
  }
  .tbl > :global([data-group-plate][data-on]:not([data-quiet])) {
    opacity: 1;
  }
  .tbl:has(.tr--interactive:active) > :global([data-group-plate][data-on]) {
    background: var(--bg-active);
  }
  .space {
    display: block;
    grid-column: 1 / -1;
  }
  .tr:global([data-leaving]) {
    grid-template-columns: var(--tracks);
  }
  .frame--stepped {
    width: 100%;
    container-type: inline-size;
  }
  .frame--stepped .tbl {
    grid-template-columns: var(--cols);
  }
  .frame--stepped .tr:not(.tr--empty) {
    padding-right: calc(var(--pad-x) - var(--cell-x, var(--space-3)));
  }
  @container (width >= 30rem) {
    .frame--stepped .tbl {
      grid-template-columns: var(--cols-sm);
    }
  }
  @container (width >= 40rem) {
    .frame--stepped .tbl {
      grid-template-columns: var(--cols-md);
    }
  }
  @container (width >= 52rem) {
    .frame--stepped .tbl {
      grid-template-columns: var(--cols-lg);
    }
  }
  .thead,
  .tbody {
    display: contents;
  }
  .tr {
    position: relative;
    isolation: isolate;
    display: grid;
    grid-column: 1 / -1;
    grid-template-columns: subgrid;
    align-items: center;
    min-height: var(--row-h);
  }
  .tr--head {
    position: sticky;
    top: 0;
    z-index: 2;
    min-height: var(--row-menu);
    border: 0;
    background: color-mix(in oklab, var(--bg-surface) 92%, transparent);
    backdrop-filter: blur(12px) saturate(1.4);
  }
  .frame--inset .tr--head {
    min-height: calc(var(--pad-x) * 2 + 1cap);
    font-size: var(--text-table-head);
  }
  .frame:not(.frame--inset) .tr--head {
    background: var(--bg-sheet);
    backdrop-filter: none;
  }
  :global(html.reduce-transparency) .tr--head {
    background: var(--bg-surface);
  }
  .tbody .tr:not(:first-child)::before {
    content: '';
    position: absolute;
    top: 0;
    left: var(--pad-x);
    right: var(--pad-x);
    height: 1px;
    background: var(--border-default);
    transition: opacity var(--fade-color) var(--curve-out);
    pointer-events: none;
  }
  .tr--selected::before,
  .tr--selected + .tr::before,
  .tr--interactive:has(.hit:focus-visible)::before,
  .tr--interactive:has(.hit:focus-visible) + .tr::before {
    opacity: 0;
  }
  @media (hover: hover) and (pointer: fine) {
    .tr--interactive:hover::before,
    .tr--interactive:hover + .tr::before {
      opacity: 0;
    }
  }
  .tbody--stale .td {
    color: var(--text-muted);
    filter: grayscale(1);
  }
  .tr::after {
    content: '';
    position: absolute;
    inset: 0.125rem var(--hover-inset);
    z-index: -1;
    border-radius: var(--radius-row);
    corner-shape: var(--corner);
    background: var(--bg-active);
    opacity: 0;
    transition: opacity var(--fade-color) var(--curve-out);
    pointer-events: none;
  }
  .tr--head::after {
    z-index: auto;
    border-radius: 0;
    background: var(--border-default);
    height: 1px;
    inset: auto var(--pad-x) 0;
    opacity: 1;
  }
  .frame--inset .tr--head {
    --_r: calc(var(--section-r, var(--radius-data)) * var(--corner-scale));
    border-radius: var(--_r) var(--_r) 0 0;
    corner-shape: var(--corner);
  }
  .tr--selected::after {
    box-shadow: var(--mark-edge);
    opacity: 1;
  }
  .th,
  .td {
    display: flex;
    align-items: center;
    gap: var(--gap-related);
    min-width: 0;
    height: 100%;
    padding: 0 var(--cell-x, var(--space-3));
    text-align: start;
  }
  .th:first-child,
  .td:first-child {
    padding-left: var(--pad-x);
  }
  .th:last-child,
  .td:last-child {
    padding-right: var(--pad-x);
  }
  .frame--stepped :is(.th, .td):last-child {
    padding-right: var(--cell-x, var(--space-3));
  }
  @container (width < 30rem) {
    .frame--stepped :global([data-from]) {
      display: none;
    }
  }
  @container (width < 40rem) {
    .frame--stepped :global([data-from]:not([data-from='sm'])) {
      display: none;
    }
  }
  @container (width < 52rem) {
    .frame--stepped :global([data-from='lg']) {
      display: none;
    }
  }
  .td :global(:is(a, button, input, [role='button']):not(.hit)) {
    position: relative;
    z-index: 1;
  }
  .cell--end {
    justify-content: flex-end;
    text-align: end;
  }
  .cell--num {
    justify-content: flex-end;
    color: var(--text-default);
    font-variant-numeric: tabular-nums;
    --rond: var(--rond-data);
    white-space: nowrap;
  }
  .td--actions {
    justify-content: flex-end;
    gap: var(--space-1);
  }
  .th {
    font-size: var(--text-table-head);
    line-height: var(--lh-table-head);
    letter-spacing: var(--track-table-head);
    font-weight: var(--wt-table-head);
    color: var(--text-muted);
    white-space: nowrap;
  }
  .th--actions {
    min-width: calc(var(--control-sm) + var(--space-4) * 2);
  }
  .th-label {
    display: block;
    text-box: trim-both cap alphabetic;
  }
  .sorter {
    display: inline-flex;
    align-items: center;
    gap: var(--space-1);
    height: 1.5rem;
    margin: 0 -0.5rem;
    padding: 0 0.5rem;
    border: none;
    border-radius: var(--radius-row);
    corner-shape: var(--corner-capsule);
    background: none;
    color: inherit;
    font: inherit;
    font-variation-settings: 'ROND' var(--rond);
    cursor: pointer;
    transition:
      background-color var(--fade-color) var(--curve-out),
      color var(--fade-color) var(--curve-out);
  }
  .cell--end .sorter {
    flex-direction: row-reverse;
  }
  @media (pointer: coarse) {
    .tr--head {
      min-height: 2.75rem;
    }
    .th {
      min-height: 2.75rem;
    }
    .sorter {
      position: relative;
      min-width: 2.75rem;
    }
    .sorter::before {
      content: '';
      position: absolute;
      inset: -0.625rem 0;
    }
  }
  @media (hover: hover) and (pointer: fine) {
    .sorter:hover {
      background: var(--bg-hover);
      color: var(--text-default);
    }
  }
  .sorter--on {
    color: var(--text-default);
  }
  .chev {
    display: flex;
    color: var(--text-faint);
    opacity: 0;
    transition:
      opacity var(--fade-color) var(--curve-out),
      color var(--fade-color) var(--curve-out),
      transform calc(var(--spring-glide-duration) * var(--motion-move)) var(--spring-glide);
  }
  .chev--desc {
    transform: rotate(180deg);
  }
  .text {
    display: block;
    min-width: 0;
    overflow: hidden;
    padding-block: 0.3em;
    margin-block: -0.3em;
    color: var(--text-default);
    white-space: nowrap;
    text-overflow: ellipsis;
  }
  .hit {
    position: absolute;
    inset: 0.125rem var(--hover-inset);
    z-index: 0;
    padding: 0;
    border: none;
    border-radius: var(--radius-row);
    corner-shape: var(--corner);
    background: none;
    cursor: pointer;
  }
  .hit::before {
    content: '';
    position: absolute;
    inset: -0.125rem calc(var(--hover-inset) * -1);
  }
  .hit:focus-visible {
    outline: var(--focus-ring-width) solid var(--focus-ring-color);
    outline-offset: -2px;
  }
  .hit {
    scroll-margin-block: var(--row-h) var(--space-2);
  }
  @media not ((hover: hover) and (pointer: fine)) {
    .tr--interactive:has(> .td > .hit:active)::after {
      background: var(--bg-active);
      opacity: 1;
    }
    .chev {
      opacity: 1;
    }
  }
  .tr--empty {
    min-height: 7rem;
  }
  .td--empty {
    grid-column: 1 / -1;
    justify-content: center;
    left: 0;
    position: sticky;
    width: var(--frame-w, 100%);
  }
  .empty-text {
    font-size: var(--text-callout);
    color: var(--text-muted);
  }
  .sr {
    position: absolute;
    width: 1px;
    height: 1px;
    overflow: hidden;
    clip-path: inset(50%);
    white-space: nowrap;
  }
  .frame:focus-visible {
    outline: var(--focus-ring-width) solid var(--focus-ring-color);
    outline-offset: var(--focus-ring-offset);
  }
  .td {
    transition: opacity var(--fade-color) var(--curve-out);
  }
  .sorter:focus-visible {
    background: var(--bg-hover);
    outline: var(--focus-ring-width) solid var(--focus-ring-color);
    outline-offset: 0;
  }
  .sorter--on .chev,
  .sorter:focus-visible .chev {
    opacity: 1;
  }
  .sorter--on .chev {
    color: var(--text-muted);
  }
  .sorter:active .chev,
  .sorter:focus-visible .chev {
    color: inherit;
  }
  @media (hover: hover) and (pointer: fine) {
    .sorter:hover .chev {
      color: inherit;
      opacity: 1;
    }
  }
  .text:focus-visible {
    border-radius: var(--radius-floor);
    outline: var(--focus-ring-width) solid var(--focus-ring-color);
    outline-offset: 1px;
  }
</style>
