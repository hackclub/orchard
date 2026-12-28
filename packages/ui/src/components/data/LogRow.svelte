<script lang="ts">
  import { clock, LEVEL_WORD, lineLevel, pieces, segments } from './log';
  import type { LogLine } from './types';
  import { tip } from '../overlays/tip.svelte';

  let {
    line,
    index,
    match,
    selected,
    current,
    times,
    precise,
    numbers,
    sources
  }: {
    line: LogLine;
    index: number;
    match: RegExp | null;
    selected: boolean;
    current: boolean;
    times: boolean;
    precise: boolean;
    numbers: number;
    sources: number;
  } = $props();

  const level = $derived(lineLevel(line));
</script>

{#snippet words(text: string)}{#each pieces(text) as piece, i (i)}{#if piece.after}<wbr
      />{/if}{#if piece.whole}<span class="whole">{piece.text}</span
      >{:else}{piece.text}{/if}{/each}{/snippet}

<div
  class="line"
  class:line--selected={selected}
  class:line--current={current}
  data-index={index}
  data-level={level}
>
  {#if numbers}
    <span class="number" data-gutter style:width="{numbers}ch">{line.number ?? ''}</span>
  {/if}
  {#if times}
    <span
      class="time"
      class:time--precise={precise}
      data-gutter
      {@attach tip(() => (line.time == null ? undefined : new Date(line.time).toISOString()))}
      >{line.time == null ? '' : clock(line.time, precise)}</span
    >
  {/if}
  <span class="level" data-gutter
    >{#if level}<span class="badge">{LEVEL_WORD[level]}</span>{/if}</span
  >
  {#if sources}
    <span class="source" style:width="{sources}ch" {@attach tip(() => line.source)}
      >{line.source ?? ''}</span
    >
  {/if}
  <span class="text" data-text
    >{#each segments(line.text, match) as part, i (i)}{#if part.match}<mark class="mark"
          >{@render words(part.text)}</mark
        >{:else if part.tone || part.bold}<span
          class="tone tone--{part.tone ?? 'plain'}"
          class:tone--bold={part.bold}>{@render words(part.text)}</span
        >{:else}{@render words(part.text)}{/if}{/each}</span
  >
</div>

<style>
  .line {
    display: flex;
    align-items: baseline;
    gap: var(--space-3);
    min-height: var(--log-row);
    padding: 0 var(--space-6) 0 var(--space-4);
  }
  :global(.surface:not(.surface--framed)) .line {
    padding-left: 0;
  }
  .line:hover {
    background: var(--console-quiet);
  }
  .line[data-level='warn'] {
    background: var(--tint-warn);
  }
  .line[data-level='error'] {
    background: var(--tint-error);
  }
  .line[data-level='warn']:hover {
    background: color-mix(in oklab, var(--amber-7) 12%, transparent);
  }
  .line[data-level='error']:hover {
    background: color-mix(in oklab, var(--red-7) 13%, transparent);
  }
  .line--current {
    box-shadow: inset 2px 0 0 var(--red-7);
  }
  .line[data-level='warn'].line--current {
    box-shadow: inset 2px 0 0 var(--amber-7);
  }
  .line.line--selected {
    background: color-mix(in oklab, var(--console-strong) 14%, transparent);
  }
  .number,
  .time,
  .level,
  .source {
    flex-shrink: 0;
    color: var(--console-dim);
    user-select: none;
  }
  .number {
    text-align: right;
  }
  .time {
    width: 8ch;
    font-variant-numeric: tabular-nums;
  }
  .time--precise {
    width: 12ch;
  }
  .level {
    width: 2rem;
  }
  .badge {
    display: inline-block;
    box-sizing: border-box;
    width: 2rem;
    border-radius: calc(var(--radius-floor) * var(--corner-scale));
    corner-shape: var(--corner);
    background: var(--level-debug);
    color: var(--console-dim);
    font-size: var(--text-micro);
    font-weight: var(--weight-code);
    line-height: var(--space-4);
    text-align: center;
  }
  .line[data-level='info'] .badge {
    background: var(--level-info);
    color: var(--on-level-info);
  }
  .line[data-level='warn'] .badge {
    background: var(--level-warn);
    color: var(--on-level-warn);
  }
  .line[data-level='error'] .badge {
    background: var(--level-error);
    color: var(--on-level-error);
  }
  .source {
    overflow: clip;
    color: var(--console-dim);
    text-overflow: ellipsis;
    white-space: nowrap;
  }
  .text {
    flex: 1;
    min-width: 0;
    white-space: pre-wrap;
    overflow-wrap: anywhere;
  }
  :global(.log--nowrap) .text {
    flex: none;
    white-space: pre;
    overflow-wrap: normal;
  }
  .text::selection,
  .text :global(::selection) {
    background: color-mix(in oklab, var(--console-strong) 24%, transparent);
  }
  .whole {
    white-space: nowrap;
  }
  .mark {
    border-radius: 2px;
    background: color-mix(in oklab, var(--amber-7) 45%, transparent);
    color: inherit;
  }
  .tone--red {
    color: var(--status-error);
  }
  .tone--green {
    color: var(--status-success);
  }
  .tone--amber {
    color: var(--status-warning);
  }
  .tone--blue {
    color: var(--status-info);
  }
  .tone--violet {
    color: var(--status-deploy);
  }
  .tone--dim {
    color: var(--console-dim);
  }
  .tone--bold {
    font-weight: var(--weight-semibold);
  }
  @container log (width < 32rem) {
    .source {
      display: none;
    }
    .line {
      gap: var(--space-2);
    }
  }
</style>
