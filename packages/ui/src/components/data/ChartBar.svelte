<script lang="ts">
  import { Pause, Play, Ruler, Undo2, ZoomIn, ZoomOut } from 'lucide-svelte';
  import type { Snippet } from 'svelte';
  import Button from '../forms/Button.svelte';
  import IconButton from '../forms/IconButton.svelte';
  import SegmentedControl from '../forms/SegmentedControl.svelte';
  import Dropdown from '../overlays/Dropdown.svelte';
  import { COMPARE_OPTIONS } from './chart-data';
  import type { ChartLink } from './chart-link.svelte';
  import RangePicker from './RangePicker.svelte';
  import type { ChartDrag, ChartRangeOption } from './types';

  let {
    link,
    label,
    ranges,
    range = $bindable(null),
    from,
    to,
    live = false,
    paused = $bindable(false),
    compare = $bindable(null),
    comparable = false,
    zoomable = true,
    onrange = undefined,
    tools = undefined
  }: {
    link: ChartLink;
    label: string;
    ranges: readonly ChartRangeOption[];
    range?: string | null;
    from: number;
    to: number;
    live?: boolean;
    paused?: boolean;
    compare?: string | null;
    comparable?: boolean;
    zoomable?: boolean;
    onrange?: (from: number, to: number, range: string | null) => void;
    tools?: Snippet;
  } = $props();

  function preset(value: string) {
    const span = ranges.find((option) => option.value === value)?.span;
    if (!span) return;
    clear();
    const now = Date.now();
    onrange?.(now - span, now, value);
  }

  function clear() {
    link.zoom = null;
    link.past = [];
    link.measured = null;
  }
</script>

<div class="bar" role="toolbar" aria-label="{label} controls">
  {#if ranges.length}
    <div class="range">
      <RangePicker
        options={ranges}
        bind:value={range}
        from={link.zoom?.from ?? from}
        to={link.zoom?.to ?? to}
        onchange={preset}
        oncustom={(a, b) => {
          clear();
          onrange?.(a, b, null);
        }}
      />
    </div>
  {/if}
  {#if comparable}
    <span class="picker">
      <Dropdown
        size="sm"
        ariaLabel="Compare"
        value={compare ?? 'none'}
        options={[{ value: 'none', label: 'No comparison' }, ...COMPARE_OPTIONS]}
        onchange={(next) => (compare = next === 'none' ? null : next)}
      />
    </span>
  {/if}
  {#if tools}{@render tools()}{/if}
  <div class="end">
    {#if zoomable}
      <IconButton
        size="sm"
        icon={Undo2}
        label="Previous zoom"
        disabled={!link.past.length}
        onclick={link.back}
      />
      <IconButton
        size="sm"
        icon={ZoomOut}
        label="Reset zoom"
        disabled={!link.zoom}
        onclick={link.reset}
      />
      <SegmentedControl
        label="Drag to"
        size="sm"
        iconOnly
        options={[
          { value: 'zoom', label: 'Drag to zoom', icon: ZoomIn },
          { value: 'measure', label: 'Drag to measure', icon: Ruler }
        ]}
        value={link.drag}
        onchange={(next) => (link.drag = next as ChartDrag)}
      />
    {/if}
    {#if live}
      <Button
        size="sm"
        icon={paused ? Play : Pause}
        aria-pressed={paused}
        onclick={() => (paused = !paused)}>{paused ? 'Resume' : 'Pause'}</Button
      >
    {/if}
  </div>
</div>

<style>
  .picker {
    display: flex;
    min-width: 0;
  }
  .range {
    display: flex;
    min-width: 0;
  }
  .bar,
  .end {
    display: flex;
    flex-wrap: wrap;
    align-items: center;
    gap: var(--gap-control);
    min-width: 0;
  }
  .end {
    margin-left: auto;
  }
  @container metrics (width < 34rem) {
    .range {
      flex: 1 0 100%;
    }
  }
</style>
