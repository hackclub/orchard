<script lang="ts">
  import { Search, SlidersHorizontal, X } from 'lucide-svelte';
  import Button from '../forms/Button.svelte';
  import Field from '../forms/Field.svelte';
  import Input from '../forms/Input.svelte';
  import SegmentedControl from '../forms/SegmentedControl.svelte';
  import Select from '../forms/Select.svelte';
  import { arrive, depart, press, reflow, reveal } from '../../motion/index';
  import Popover from '../overlays/Popover.svelte';
  import { fromLocalInput, isFiltering, NO_FILTERS, rangeLabel, RANGES, toLocalInput } from './log';
  import type { LogFilters, LogRange } from './types';
  import { tip } from '../overlays/tip.svelte';

  let {
    filters,
    change,
    shown,
    total,
    sources,
    sourceLabel,
    timed,
    field = $bindable()
  }: {
    filters: LogFilters;
    change: (next: Partial<LogFilters>) => void;
    shown: number;
    total: number;
    sources: string[];
    sourceLabel: string;
    timed: boolean;
    field?: HTMLInputElement;
  } = $props();

  const LEVELS = [
    { value: 'all', label: 'All' },
    { value: 'warn', label: 'Warnings' },
    { value: 'error', label: 'Errors' }
  ];

  const active = $derived(isFiltering(filters));
  const chips = $derived(
    [
      filters.level !== 'all' && {
        id: 'level',
        label: filters.level === 'error' ? 'Errors' : 'Warnings and errors',
        clear: { level: 'all' as const }
      },
      isFiltering({ ...NO_FILTERS, range: filters.range, from: filters.from, to: filters.to }) && {
        id: 'time',
        label: rangeLabel(filters),
        clear: { range: 'all' as const, from: null, to: null }
      },
      filters.source !== null && {
        id: 'source',
        label: filters.source,
        clear: { source: null }
      }
    ].filter((chip) => !!chip)
  );
</script>

<div class="bar">
  <span class="glyph"><Search size={14} aria-hidden="true" /></span>
  <input
    bind:this={field}
    class="query"
    type="text"
    placeholder="Filter logs"
    aria-label="Filter logs"
    spellcheck="false"
    autocomplete="off"
    value={filters.query}
    oninput={(event) => change({ query: event.currentTarget.value })}
    onkeydown={(event) => {
      if (event.key !== 'Escape' || !filters.query) return;
      event.stopPropagation();
      change({ query: '' });
    }}
  />
  <span class="count" role="status"
    >{#if active}{shown.toLocaleString()} of {total.toLocaleString()}{:else}{total.toLocaleString()}<span
        class="unit">{' '}{total === 1 ? 'line' : 'lines'}</span
      >{/if}</span
  >
  <Popover placement="bottom-end" label="Filters">
    {#snippet trigger(attrs)}
      <button
        {...attrs}
        type="button"
        class="more"
        aria-label="Filters"
        {@attach tip('Filters')}
        {@attach press('tint')}
      >
        <SlidersHorizontal size={14} aria-hidden="true" />
      </button>
    {/snippet}
    {#snippet children({ close })}
      <div class="panel">
        <Field label="Level">
          <SegmentedControl
            label="Level"
            grow
            options={LEVELS}
            value={filters.level}
            onchange={(level) => change({ level: level as LogFilters['level'] })}
          />
        </Field>
        {#if timed}
          <Field label="Time">
            <Select
              value={filters.range}
              onchange={(event: Event & { currentTarget: HTMLSelectElement }) =>
                change({ range: event.currentTarget.value as LogRange })}
            >
              {#each RANGES as range (range.value)}
                <option value={range.value}>{range.label}</option>
              {/each}
            </Select>
          </Field>
          {#if filters.range === 'custom'}
            {#each ['from', 'to'] as const as edge (edge)}
              <Field label={edge === 'from' ? 'From' : 'To'}>
                <Input
                  type="datetime-local"
                  step="1"
                  value={toLocalInput(filters[edge])}
                  onchange={(event: Event & { currentTarget: HTMLInputElement }) =>
                    change({ [edge]: fromLocalInput(event.currentTarget.value) })}
                />
              </Field>
            {/each}
          {/if}
        {/if}
        {#if sources.length > 1}
          <Field label={sourceLabel}>
            <Select
              value={filters.source ?? ''}
              onchange={(event: Event & { currentTarget: HTMLSelectElement }) =>
                change({ source: event.currentTarget.value || null })}
            >
              <option value="">All</option>
              {#each sources as source (source)}<option value={source}>{source}</option>{/each}
            </Select>
          </Field>
        {/if}
        {#if active}
          <Button
            onclick={() => {
              change(NO_FILTERS);
              close();
            }}>Clear filters</Button
          >
        {/if}
      </div>
    {/snippet}
  </Popover>
</div>
{#if chips.length}
  <div class="chips" transition:reveal {@attach reflow()}>
    {#each chips as chip (chip.id)}
      <button
        type="button"
        class="chip"
        aria-label="Remove filter {chip.label}"
        {@attach tip(() => `Remove filter ${chip.label}`)}
        in:arrive
        out:depart
        {@attach press('control')}
        onclick={() => {
          change(chip.clear);
          field?.focus();
        }}
      >
        <span class="chip-label">{chip.label}</span>
        <X size={12} aria-hidden="true" />
      </button>
    {/each}
  </div>
{/if}

<style>
  .bar {
    --bar-r: var(--radius-control);
    --bar-gap: var(--space-1);
    display: flex;
    flex: 1 1 0;
    align-items: center;
    gap: var(--gap-control-sm);
    min-width: 0;
    max-width: 36rem;
    height: 2rem;
    padding: 0 var(--bar-gap) 0 var(--space-2);
    border-radius: calc(var(--bar-r) * var(--corner-scale));
    corner-shape: var(--corner);
    background: var(--console-quiet);
    color: var(--text-muted);
    font-size: var(--text-callout);
  }
  .bar:focus-within:has(.query:focus) {
    outline: var(--focus-ring-width) solid var(--focus-ring-color);
    outline-offset: calc(var(--focus-ring-width) * -1);
  }
  .chips {
    --bar-r: var(--radius-control);
    --bar-gap: var(--space-1);
    position: relative;
    display: flex;
    flex: 1 0 100%;
    flex-wrap: wrap;
    order: 1;
    gap: var(--space-1);
    min-width: 0;
  }
  .glyph {
    display: flex;
    flex-shrink: 0;
  }
  .query {
    flex: 1 1 0;
    min-width: 5rem;
    height: 100%;
    padding: 0;
    border: none;
    outline: none;
    background: none;
    color: var(--text-default);
    font: inherit;
  }
  .query::placeholder {
    color: var(--text-muted);
  }
  @media (pointer: coarse) {
    .query {
      font-size: 1rem;
    }
  }
  .chip,
  .more {
    position: relative;
    height: 1.5rem;
    border: none;
    border-radius: calc((var(--bar-r) - var(--bar-gap)) * var(--corner-scale));
    corner-shape: var(--corner);
    color: var(--text-default);
    cursor: pointer;
    --motion-also:
      background-color var(--fade-color) var(--curve-out), color var(--fade-color) var(--curve-out);
  }
  .chip {
    display: inline-flex;
    align-items: center;
    gap: var(--space-1);
    max-width: 100%;
    padding: 0 0.375rem 0 var(--space-2);
    background: var(--console-hover);
    font-size: var(--text-caption);
  }
  .chip-label {
    min-width: 0;
    overflow-x: clip;
    text-overflow: ellipsis;
    white-space: nowrap;
  }
  .more {
    display: grid;
    flex-shrink: 0;
    place-items: center;
    width: 1.5rem;
    padding: 0;
    background: none;
    color: var(--text-muted);
  }
  .chip:hover,
  .more:hover,
  .more[aria-expanded='true'] {
    background: color-mix(in oklab, var(--console-strong) 12%, transparent);
    color: var(--text-default);
  }
  .chip:focus-visible,
  .more:focus-visible {
    outline: var(--focus-ring-width) solid var(--focus-ring-color);
    outline-offset: var(--focus-ring-offset);
  }
  @media (pointer: coarse) {
    .chip::after,
    .more::after {
      position: absolute;
      inset: -0.625rem -0.25rem;
      content: '';
    }
  }
  .count {
    flex-shrink: 0;
    font-size: var(--text-caption);
    font-variant-numeric: tabular-nums;
    --rond: var(--rond-data);
    white-space: nowrap;
  }
  @container log (width < 28rem) {
    .unit {
      display: none;
    }
  }
  .panel {
    display: flex;
    flex-direction: column;
    gap: var(--gap-field);
    width: 16rem;
  }
</style>
