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
  <span class="level" data-gutter
    >{#if level}<span class="badge">{LEVEL_WORD[level]}</span>{/if}</span
  >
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
    padding: 0 var(--space-6) 0 var(--inset-card);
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
    background: var(--tint-warn);
  }
  .line[data-level='error'] {
    background: var(--tint-error);
  }
  @media (hover: hover) and (pointer: fine) {
    .line[data-level='warn']:hover {
      background: var(--tint-warn-hover);
    }
  }
  @media (hover: hover) and (pointer: fine) {
    .line[data-level='error']:hover {
      background: var(--tint-error-hover);
    }
  }
  .line--current {
    box-shadow: inset 2px 0 0 var(--red-7);
  }
  .line[data-level='warn'].line--current {
    box-shadow: inset 2px 0 0 var(--amber-7);
  }
  .line.line--selected {
    background: var(--tint-selected);
  }
  .number,
  .time,
  .level,
  .source {
    flex-shrink: 0;
    color: var(--console-dim);
    user-select: none;
  }
  .line:is([data-level='warn'], [data-level='error']) :is(.number, .time) {
    color: var(--console-dim);
  }
  .line--selected :is(.number, .time, .source) {
    color: var(--console-text);
  }
  .number {
    text-align: right;
  }
  .time {
    font-variant-numeric: tabular-nums;
    white-space: nowrap;
  }
  .level {
    width: 2rem;
  }
  .badge {
    display: inline-block;
    box-sizing: border-box;
    width: 2rem;
    border-radius: var(--radius-mark);
    corner-shape: var(--corner-capsule);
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
  .line--selected .level {
    color: var(--console-strong);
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
    margin-inline: calc(var(--space-1) * -1);
    padding-inline: var(--space-1);
    box-decoration-break: clone;
    border-radius: var(--radius-mark);
    corner-shape: var(--corner-capsule);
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
    }
  }
</style>
