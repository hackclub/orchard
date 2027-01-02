<script lang="ts">
  import { Check, SlidersHorizontal } from '@lucide/svelte';
  import Button from '../forms/Button.svelte';
  import IconButton from '../forms/IconButton.svelte';
  import Input from '../forms/Input.svelte';
  import SegmentedControl from '../forms/SegmentedControl.svelte';
  import Icon from '../icons/Icon.svelte';
  import Popover from '../overlays/Popover.svelte';
  import { reveal } from '../../motion/index';
  import { fromLocalInput, isFiltering, NO_FILTERS, RANGES, toLocalInput } from './log';
  import type { LogPanel } from './log-host.svelte';
  import type { LogFilters } from './types';

  let { panel }: { panel: LogPanel } = $props();

  const LEVELS = [
    { value: 'all', label: 'All' },
    { value: 'warn', label: 'Warnings' },
    { value: 'error', label: 'Errors' }
  ];
  const PRESETS = RANGES.filter((range) => range.value !== 'custom');

  const active = $derived(isFiltering(panel.filters));
  const narrowed = $derived(isFiltering({ ...panel.filters, query: '' }));
  const every = $derived(`Every ${panel.sourceLabel.toLowerCase()}`);
</script>

{#snippet row(label: string, on: boolean, pick: () => void)}
  <button type="button" class="preset" aria-pressed={on} onclick={pick}>
    <span class="check"
      >{#if on}<Icon icon={Check} size={14} />{/if}</span
    >
    <span class="preset-text">{label}</span>
  </button>
{/snippet}

<span class="filters" class:filters--on={narrowed}>
  <Popover placement="bottom-end" label="Filters">
    {#snippet trigger(attrs)}
      <IconButton {...attrs} size="sm" icon={SlidersHorizontal} label="Filters" />
    {/snippet}
    {#snippet children({ close })}
      <div class="panel">
        <div class="group">
          <span class="label">Level</span>
          <SegmentedControl
            label="Level"
            size="sm"
            grow
            options={LEVELS}
            value={panel.filters.level}
            onchange={(level) => panel.change({ level: level as LogFilters['level'] })}
          />
        </div>
        {#if panel.timed}
          <div class="group">
            <span class="label">Time</span>
            <div class="presets" role="group" aria-label="Time range">
              {#each PRESETS as range (range.value)}
                {@render row(range.label, panel.filters.range === range.value, () =>
                  panel.change({ range: range.value, from: null, to: null })
                )}
              {/each}
            </div>
            <div class="range">
              {#each ['from', 'to'] as const as edge (edge)}
                {@const name = edge === 'from' ? 'From' : 'To'}
                <span class="range-label">{name}</span>
                <Input
                  type="datetime-local"
                  size="sm"
                  step="1"
                  aria-label={name}
                  value={panel.filters.range === 'custom' ? toLocalInput(panel.filters[edge]) : ''}
                  oninput={(event: Event & { currentTarget: HTMLInputElement }) =>
                    panel.change({
                      range: 'custom',
                      ...(panel.filters.range === 'custom' ? {} : { from: null, to: null }),
                      [edge]: fromLocalInput(event.currentTarget.value)
                    })}
                />
              {/each}
            </div>
          </div>
        {/if}
        {#if panel.sources.length > 1}
          <div class="group">
            <span class="label">{panel.sourceLabel}</span>
            <div class="presets presets--scroll" role="group" aria-label={panel.sourceLabel}>
              {@render row(every, panel.filters.source === null, () =>
                panel.change({ source: null })
              )}
              {#each panel.sources as source (source)}
                {@render row(source, panel.filters.source === source, () =>
                  panel.change({ source })
                )}
              {/each}
            </div>
          </div>
        {/if}
        {#if active}
          <div class="foot" transition:reveal>
            <Button
              variant="ghost"
              size="sm"
              onclick={() => {
                panel.change(NO_FILTERS);
                close();
              }}>Clear filters</Button
            >
          </div>
        {/if}
      </div>
    {/snippet}
  </Popover>
</span>

<style>
  .filters {
    display: flex;
    flex-shrink: 0;
  }
  .filters :global(.button.ui-control) {
    --ctl-h: 1.5rem;
    color: var(--console-dim);
  }
  .filters--on :global(.button.ui-control) {
    color: var(--accent-9);
  }
  .panel {
    display: flex;
    flex-direction: column;
    gap: var(--space-3);
    width: calc(18rem - 2 * var(--inset-panel));
    max-width: 100%;
  }
  .group {
    display: flex;
    flex-direction: column;
    gap: 0.375rem;
    min-width: 0;
  }
  .label {
    color: var(--text-faint);
    font-size: var(--text-caption);
    font-weight: var(--weight-medium);
  }
  .presets {
    display: flex;
    flex-direction: column;
  }
  .presets--scroll {
    max-height: 10rem;
    overflow-y: auto;
  }
  .preset {
    display: flex;
    flex-shrink: 0;
    align-items: center;
    gap: var(--space-2);
    min-width: 0;
    height: var(--control-md);
    padding: 0 var(--space-2);
    border: none;
    border-radius: calc(var(--radius-sm) * var(--corner-scale));
    corner-shape: var(--corner);
    background: none;
    color: var(--text-default);
    font-size: var(--text-callout);
    text-align: left;
    cursor: pointer;
  }
  @media (hover: hover) and (pointer: fine) {
    .preset:hover {
      background: var(--bg-hover);
    }
  }
  .preset:focus-visible {
    outline: var(--focus-ring-width) solid var(--focus-ring-color);
    outline-offset: calc(var(--focus-ring-width) * -1);
  }
  .check {
    display: grid;
    flex-shrink: 0;
    place-items: center;
    width: 1rem;
    color: var(--accent-9);
  }
  .preset-text {
    min-width: 0;
    overflow: hidden;
    text-overflow: ellipsis;
    white-space: nowrap;
  }
  .range {
    display: grid;
    grid-template-columns: auto minmax(0, 1fr);
    align-items: center;
    gap: 0.375rem var(--space-2);
    padding: var(--space-1) var(--space-2) 0;
  }
  .range-label {
    color: var(--text-muted);
    font-size: var(--text-footnote);
  }
  .foot {
    display: flex;
    justify-content: flex-end;
    padding-top: var(--space-2);
    border-top: 1px solid var(--rule);
  }
  @media (pointer: coarse) {
    .preset {
      height: var(--control-touch, 2.75rem);
    }
  }
</style>
