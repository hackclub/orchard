<script lang="ts" generics="T">
  import type { TableColumn, TableProps } from '../../contracts';
  import Glyph from './Glyph.svelte';
  import { hideHint, isTruncated, showHint } from './hint';
  import { ariaSort, cellValue, nextSort, sortRows } from './sort';

  let {
    columns,
    rows,
    cell,
    row,
    rowKey = (_item: T, i: number) => i,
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

  let over: HTMLElement | null = null;

  function toggle(column: TableColumn<T>) {
    const next = nextSort(sort, column);
    sort = next;
    onsort?.(next);
  }

  function onpointermove(event: PointerEvent) {
    if (event.pointerType === 'touch') return;
    const body = event.currentTarget as HTMLElement;
    const clipped = document
      .elementsFromPoint(event.clientX, event.clientY)
      .find(
        (el): el is HTMLElement =>
          el instanceof HTMLElement &&
          body.contains(el) &&
          !el.title &&
          getComputedStyle(el).textOverflow === 'ellipsis' &&
          isTruncated(el)
      );
    if (clipped === (over ?? undefined)) return;
    if (over) hideHint(over);
    over = clipped ?? null;
    if (clipped) showHint(clipped, clipped.textContent?.trim());
  }

  function letGo() {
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

  function box(node: HTMLElement) {
    const measure = () => {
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
    return () => {
      sizes.disconnect();
      content.disconnect();
    };
  }
</script>

<div
  class={['frame', className]}
  class:frame--inset={inset}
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
    style:grid-template-columns={stepped ? undefined : template}
    style:--cols={stepped ? templates[0] : undefined}
    style:--cols-sm={stepped ? templates[1] : undefined}
    style:--cols-md={stepped ? templates[2] : undefined}
    style:--cols-lg={stepped ? templates[3] : undefined}
    aria-label={label}
    aria-busy={loading ? true : undefined}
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
                    <Glyph
                      name={on ? 'chevron-up' : 'chevrons-up-down'}
                      size={12}
                      strokeWidth={2.5}
                    />
                  </span>
                </button>
              {:else}
                <span class="th-label">{col.label ?? ''}</span>
              {/if}
            </th>
          {/each}
          {#if actions}
            <th class="th" scope="col"><span class="sr">{actionsLabel}</span></th>
          {/if}
        </tr>
      </thead>
    {/if}
    <tbody
      class="tbody"
      class:tbody--stale={loading && !waiting}
      {onpointermove}
      onpointerleave={letGo}
      {onfocusin}
      onfocusout={letGo}
    >
      {#if waiting}
        {#each { length: loadingRows } as _, i (i)}
          <tr class="tr">
            {#each columns as col, c (col.id)}
              <td
                class="td"
                class:cell--end={col.align === 'end' || col.numeric}
                data-from={col.from}
              >
                {#if i === 0 && c === 0}<span class="sr">Loading</span>{/if}
                <span
                  class="bone"
                  style:width={col.numeric ? '2.5rem' : SKELETON[(i * 2 + c) % SKELETON.length]}
                ></span>
              </td>
            {/each}
            {#if actions}<td class="td"></td>{/if}
          </tr>
        {/each}
      {:else}
        {#each sorted as item, i (rowKey(item, i))}
          <tr
            class="tr"
            class:tr--interactive={isActive(item)}
            class:tr--selected={rowSelected?.(item) ?? false}
            aria-selected={rowSelected ? rowSelected(item) : undefined}
            oncontextmenu={onRowContextMenu ? (e) => onRowContextMenu(item, e) : undefined}
          >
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
                    <span class="text" data-allow-clip>{cellValue(item, col) ?? ''}</span>
                  {/if}
                </td>
              {/each}
            {/if}
            {#if actions}<td class="td td--actions">{@render actions(item, i)}</td>{/if}
          </tr>
        {:else}
          <tr class="tr tr--empty">
            <td class="td td--empty" colspan={columns.length + (actions ? 1 : 0)}>
              {#if empty}{@render empty()}{:else}<span class="empty-text">{emptyText}</span>{/if}
            </td>
          </tr>
        {/each}
      {/if}
    </tbody>
  </table>
</div>

<style>
  .frame {
    --row-h: 2.75rem;
    --pad-x: 1rem;
    --hover-inset: 0.375rem;
    position: relative;
    min-width: 0;
    overflow-x: auto;
  }
  .frame--dense {
    --row-h: 2.25rem;
  }
  .frame--compact {
    --pad-x: 0.75rem;
    --cell-x: 0.375rem;
  }
  .frame--inset {
    border-radius: calc(var(--section-r, var(--radius-card)) * var(--corner-scale));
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
    display: grid;
    width: 100%;
    border-collapse: collapse;
    font-size: var(--text-body);
    line-height: var(--lh-body);
  }
  .frame--stepped {
    width: 100%;
    container-type: inline-size;
  }
  .frame--stepped .tbl {
    grid-template-columns: var(--cols);
  }
  .frame--stepped .tr:not(.tr--empty) {
    padding-right: calc(var(--pad-x) - var(--cell-x, 0.75rem));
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
    min-height: 2.25rem;
    background: color-mix(in oklab, var(--bg-surface) 92%, transparent);
    backdrop-filter: blur(12px) saturate(1.4);
  }
  .tr--head::after {
    content: '';
    position: absolute;
    right: var(--pad-x);
    bottom: 0;
    left: var(--pad-x);
    height: 1px;
    background: var(--border-default);
    pointer-events: none;
  }
  .frame--inset .tr--head {
    background: var(--bg-surface);
    backdrop-filter: none;
    min-height: calc(var(--pad-x) * 2 + 1cap);
    font-size: var(--text-caption);
  }
  .frame:not(.frame--inset) .tr--head {
    background: var(--bg-sheet);
    backdrop-filter: none;
  }
  .tbody .tr:not(:first-child)::before {
    content: '';
    position: absolute;
    top: 0;
    left: var(--pad-x);
    right: var(--pad-x);
    height: 1px;
    background: var(--border-default);
    transition: opacity var(--dur-fast) ease;
    pointer-events: none;
  }
  .tbody--stale .td {
    opacity: 0.55;
  }
  .tr--interactive::after {
    content: '';
    position: absolute;
    inset: 0.125rem var(--hover-inset);
    z-index: -1;
    border-radius: calc(
      (var(--section-r, var(--radius-card)) - var(--hover-inset)) * var(--corner-scale)
    );
    corner-shape: var(--corner);
    background: var(--bg-hover);
    opacity: 0;
    transition: opacity var(--dur-fast) ease;
    pointer-events: none;
  }
  .tr--interactive:hover::after,
  .tr--interactive:has(.hit:focus-visible)::after {
    opacity: 1;
  }
  .tr--selected::after,
  .tr--selected.tr--interactive:hover::after {
    opacity: 1;
    background: var(--bg-active);
  }
  .tr--selected::before,
  .tr--selected + .tr::before {
    opacity: 0;
  }
  .tr--interactive:active::after {
    background: var(--bg-active);
  }
  .tr--interactive:hover::before,
  .tr--interactive:hover + .tr::before,
  .tr--interactive:has(.hit:focus-visible)::before,
  .tr--interactive:has(.hit:focus-visible) + .tr::before {
    opacity: 0;
  }
  .th,
  .td {
    display: flex;
    align-items: center;
    gap: 0.5rem;
    min-width: 0;
    height: 100%;
    padding: 0 var(--cell-x, 0.75rem);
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
    padding-right: var(--cell-x, 0.75rem);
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
    gap: 0.25rem;
  }
  .th {
    font-size: var(--text-caption);
    line-height: var(--lh-caption);
    font-weight: var(--weight-medium);
    color: var(--text-muted);
    white-space: nowrap;
  }
  .th-label {
    display: block;
    text-box: trim-both cap alphabetic;
  }
  .sorter {
    display: inline-flex;
    align-items: center;
    gap: 0.25rem;
    height: 1.5rem;
    margin: 0 -0.5rem;
    padding: 0 0.5rem;
    border: none;
    border-radius: calc(0.375rem * var(--corner-scale));
    corner-shape: var(--corner);
    background: none;
    color: inherit;
    font: inherit;
    font-variation-settings: 'ROND' var(--rond);
    cursor: pointer;
    transition:
      background-color var(--dur-fast) ease,
      color var(--dur-fast) ease;
  }
  .cell--end .sorter {
    flex-direction: row-reverse;
  }
  .sorter:hover {
    background: var(--bg-hover);
    color: var(--text-default);
  }
  .sorter--on {
    color: var(--text-default);
  }
  .chev {
    display: flex;
    color: var(--text-faint);
    opacity: 1;
    transition:
      color var(--dur-fast) ease,
      transform var(--spring-glide-duration) var(--spring-glide);
  }
  .sorter:hover .chev {
    opacity: 1;
  }
  .sorter--on .chev {
    color: var(--text-muted);
    opacity: 1;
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
    inset: 0;
    z-index: 0;
    padding: 0;
    border: none;
    border-radius: 0;
    background: none;
    cursor: pointer;
  }
  .hit:focus-visible {
    outline: var(--focus-ring-width) solid var(--focus-ring-color);
    border-radius: calc(var(--section-r, var(--radius-card)) * var(--corner-scale));
    outline-offset: -4px;
  }
  .bone {
    display: block;
    height: 0.625rem;
    border-radius: var(--radius-pill);
    background: var(--skeleton-base);
    animation: breathe 0.9s ease-in-out infinite alternate;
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
  :global(html.reduce-transparency) .tr--head {
    background: var(--bg-surface);
  }
  @keyframes breathe {
    to {
      opacity: 0.45;
    }
  }
  @media (prefers-reduced-motion: reduce) {
    .bone {
      animation: none;
    }
  }
  .frame:focus-visible {
    outline: var(--focus-ring-width) solid var(--focus-ring-color);
    outline-offset: var(--focus-ring-offset);
  }
  .td {
    transition: opacity var(--dur-fast) ease;
  }
  .sorter:focus-visible {
    outline: var(--focus-ring-width) solid var(--focus-ring-color);
    outline-offset: 0;
  }
  :is(.sorter:hover, .sorter--on) .chev {
    color: var(--text-default);
  }
  .text:focus-visible {
    border-radius: var(--radius-floor);
    outline: var(--focus-ring-width) solid var(--focus-ring-color);
    outline-offset: 1px;
  }
</style>
