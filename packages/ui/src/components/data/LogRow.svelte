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
    levels,
    times,
    precise,
    formatTime,
    formatText,
    stampWidth,
    numbers,
    sources
  }: {
    line: LogLine;
    index: number;
    match: RegExp | null;
    selected: boolean;
    current: boolean;
    levels: boolean;
    times: boolean;
    precise: boolean;
    formatTime: ((time: number) => string) | undefined;
    formatText: ((text: string) => string) | undefined;
    stampWidth: number;
    numbers: number;
    sources: number;
  } = $props();

  const LONG_STAMP = 12;

  const iso = $derived(line.time == null ? undefined : new Date(line.time).toISOString());
  const level = $derived(lineLevel(line));
  const shown = $derived(formatText ? formatText(line.text) : line.text);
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
  {#if levels}<span class="level" data-gutter>{level ? LEVEL_WORD[level] : ''}</span>{/if}
  {#if times}
    <span
      class="time"
      class:time--long={stampWidth > LONG_STAMP}
      style:width="{stampWidth}ch"
      data-gutter
      data-ts={formatTime ? iso : undefined}
      {@attach tip(() => (formatTime ? undefined : iso))}
      >{line.time == null
        ? ''
        : formatTime
          ? formatTime(line.time)
          : clock(line.time, precise)}</span
    >
  {/if}
  {#if sources}
    <span class="source" style:width="{sources}ch" {@attach tip(() => line.source)}
      >{line.source ?? ''}</span
    >
  {/if}
  <span class="text" data-text
    >{#each segments(shown, match) as part, i (i)}{#if part.match}<mark class="mark"
          >{@render words(part.text)}</mark
        >{:else if part.href}<a
          class="link"
          href={part.href}
          target="_blank"
          rel="noopener noreferrer">{@render words(part.text)}</a
        >{:else if part.tone || part.color || part.fill || part.bold || part.italic || part.underline}<span
          class="tone tone--{part.tone ?? 'plain'}"
          class:tone--bold={part.bold}
          class:tone--italic={part.italic}
          class:tone--underline={part.underline}
          style:color={part.color}
          style:background={part.fill}>{@render words(part.text)}</span
        >{:else}{@render words(part.text)}{/if}{/each}</span
  >
</div>

<style>
  .line {
    display: flex;
    align-items: baseline;
    gap: var(--space-3);
    min-height: var(--log-row);
    padding: 0 0.875rem;
  }
  :global(.surface:not(.surface--framed)) .line {
    padding-left: 0;
  }
  @media (hover: hover) and (pointer: fine) {
    .line:hover {
      background: var(--console-quiet);
    }
  }
  .line[data-level='warn'] {
    background: color-mix(in oklab, var(--amber-7) 6%, transparent);
  }
  .line[data-level='error'] {
    background: color-mix(in oklab, var(--red-7) 7%, transparent);
  }
  @media (hover: hover) and (pointer: fine) {
    .line[data-level='warn']:hover {
      background: color-mix(in oklab, var(--amber-7) 10%, transparent);
    }
    .line[data-level='error']:hover {
      background: color-mix(in oklab, var(--red-7) 11%, transparent);
    }
  }
  .line.line--selected {
    background: color-mix(in oklab, var(--accent) 10%, transparent);
  }
  .line.line--current {
    background: color-mix(in oklab, var(--red-7) 16%, transparent);
  }
  @media (hover: hover) and (pointer: fine) {
    .line.line--current:hover {
      background: color-mix(in oklab, var(--red-7) 16%, transparent);
    }
  }
  .line.line--current.line--selected {
    background: color-mix(in oklab, var(--accent) 10%, transparent);
  }
  @media (hover: hover) and (pointer: fine) {
    .line.line--selected:hover,
    .line.line--selected[data-level]:hover,
    .line.line--current.line--selected:hover {
      background: color-mix(in oklab, var(--accent) 10%, transparent);
    }
  }
  .number,
  .time,
  .level,
  .source {
    flex-shrink: 0;
    color: var(--console-faint);
    user-select: none;
  }
  .number {
    text-align: right;
  }
  .time {
    white-space: nowrap;
  }
  @media (hover: hover) and (pointer: fine) {
    .line:hover .time {
      color: var(--console-dim);
    }
  }
  .level {
    width: 3ch;
    font-weight: var(--weight-medium);
  }
  .line[data-level='info'] .level {
    color: var(--status-info);
  }
  .line[data-level='warn'] .level {
    color: var(--amber-9);
  }
  .line[data-level='error'] .level {
    color: var(--red-9);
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
    background: color-mix(in oklab, var(--accent) 24%, transparent);
  }
  .whole {
    white-space: nowrap;
  }
  .mark {
    border-radius: var(--radius-mark);
    corner-shape: var(--corner);
    background: color-mix(in oklab, var(--amber-7) 45%, transparent);
    color: inherit;
  }
  .tone--red {
    color: var(--ansi-red);
  }
  .tone--green {
    color: var(--ansi-green);
  }
  .tone--amber {
    color: var(--ansi-amber);
  }
  .tone--blue {
    color: var(--ansi-blue);
  }
  .tone--violet {
    color: var(--ansi-violet);
  }
  .tone--dim {
    color: var(--console-dim);
  }
  .tone--italic {
    font-style: italic;
  }
  .tone--underline,
  .link {
    text-decoration: underline;
    text-underline-offset: 2px;
  }
  .link {
    color: var(--ansi-blue);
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
    .line:has(.time--long) {
      flex-wrap: wrap;
      row-gap: 0;
    }
    .time--long {
      flex-basis: 100%;
      order: -1;
    }
  }
</style>
