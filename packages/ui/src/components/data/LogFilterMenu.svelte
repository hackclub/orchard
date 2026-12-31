<script lang="ts">
  import { SlidersHorizontal } from '@lucide/svelte';
  import Button from '../forms/Button.svelte';
  import Field from '../forms/Field.svelte';
  import IconButton from '../forms/IconButton.svelte';
  import Input from '../forms/Input.svelte';
  import SegmentedControl from '../forms/SegmentedControl.svelte';
  import Select from '../forms/Select.svelte';
  import Popover from '../overlays/Popover.svelte';
  import { fromLocalInput, isFiltering, NO_FILTERS, RANGES, toLocalInput } from './log';
  import type { LogPanel } from './log-host.svelte';
  import type { LogFilters, LogRange } from './types';

  let { panel }: { panel: LogPanel } = $props();

  const LEVELS = [
    { value: 'all', label: 'All' },
    { value: 'warn', label: 'Warnings' },
    { value: 'error', label: 'Errors' }
  ];

  const active = $derived(isFiltering(panel.filters));
  const narrowed = $derived(isFiltering({ ...panel.filters, query: '' }));
</script>

<span class="filters" class:filters--on={narrowed}>
  <Popover placement="bottom-end" label="Filters">
    {#snippet trigger(attrs)}
      <IconButton {...attrs} size="sm" icon={SlidersHorizontal} label="Filters" />
    {/snippet}
    {#snippet children({ close })}
      <div class="panel">
        <Field label="Level">
          <SegmentedControl
            label="Level"
            grow
            options={LEVELS}
            value={panel.filters.level}
            onchange={(level) => panel.change({ level: level as LogFilters['level'] })}
          />
        </Field>
        {#if panel.timed}
          <Field label="Time">
            <Select
              value={panel.filters.range}
              onchange={(event: Event & { currentTarget: HTMLSelectElement }) =>
                panel.change({ range: event.currentTarget.value as LogRange })}
            >
              {#each RANGES as range (range.value)}
                <option value={range.value}>{range.label}</option>
              {/each}
            </Select>
          </Field>
          {#if panel.filters.range === 'custom'}
            {#each ['from', 'to'] as const as edge (edge)}
              <Field label={edge === 'from' ? 'From' : 'To'}>
                <Input
                  type="datetime-local"
                  step="1"
                  value={toLocalInput(panel.filters[edge])}
                  onchange={(event: Event & { currentTarget: HTMLInputElement }) =>
                    panel.change({ [edge]: fromLocalInput(event.currentTarget.value) })}
                />
              </Field>
            {/each}
          {/if}
        {/if}
        {#if panel.sources.length > 1}
          <Field label={panel.sourceLabel}>
            <Select
              value={panel.filters.source ?? ''}
              onchange={(event: Event & { currentTarget: HTMLSelectElement }) =>
                panel.change({ source: event.currentTarget.value || null })}
            >
              <option value="">All</option>
              {#each panel.sources as source (source)}<option value={source}>{source}</option
                >{/each}
            </Select>
          </Field>
        {/if}
        {#if active}
          <Button
            onclick={() => {
              panel.change(NO_FILTERS);
              close();
            }}>Clear filters</Button
          >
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
  .filters--on :global(.button[aria-haspopup]) {
    background-color: color-mix(in oklab, var(--ink) 9%, transparent);
    color: var(--text-default);
  }
  .panel {
    display: flex;
    flex-direction: column;
    gap: var(--gap-field);
    width: 16rem;
  }
</style>
