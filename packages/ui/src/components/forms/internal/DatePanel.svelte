<script lang="ts">
  import { ChevronLeft, ChevronRight } from 'lucide-svelte';
  import { onDestroy, onMount, tick, untrack } from 'svelte';
  import Button from '../Button.svelte';
  import IconButton from '../IconButton.svelte';
  import {
    addDays,
    addMonths,
    between,
    dayKey,
    formatDay,
    monthGrid,
    readDay,
    readTime,
    timeOf,
    today,
    weekStart,
    weekdayOf,
    within,
    type Day
  } from './calendar';
  import { setNative } from './native';

  let { field, timed, onclose }: { field: HTMLInputElement; timed: boolean; onclose: () => void } =
    $props();

  const uid = $props.id();
  const now = today();
  const firstDay = weekStart(undefined);

  let value = $state(untrack(() => field.value));
  let shown = $state<Day>(untrack(() => nearest(readDay(field.value) ?? now)));
  let grid = $state<HTMLElement>();
  let typed = false;

  const picked = $derived(readDay(value));
  const time = $derived(readTime(value));
  const weeks = $derived(monthGrid(shown, firstDay));
  const month = $derived(formatDay(shown, { month: 'long', year: 'numeric' }));

  onMount(() => {
    const frame = requestAnimationFrame(() => focusDay());
    return () => cancelAnimationFrame(frame);
  });

  $effect(() => {
    const read = () => {
      if (field.value === value) return;
      value = field.value;
      const day = readDay(value);
      if (day) shown = nearest(day);
    };
    field.addEventListener('input', read);
    return () => field.removeEventListener('input', read);
  });

  function limits(): [Day | null, Day | null] {
    return [readDay(field.min), readDay(field.max)];
  }

  function nearest(day: Day): Day {
    const [min, max] = limits();
    if (min && dayKey(day) < dayKey(min)) return min;
    if (max && dayKey(day) > dayKey(max)) return max;
    return day;
  }

  const allowed = (day: Day) => between(day, ...limits());
  const seconds = () => Number(field.step) > 0 && Number(field.step) < 60;

  function write(next: string) {
    value = next;
    setNative(field, next);
  }

  function pick(day: Day, at = time) {
    if (!allowed(day)) return;
    shown = day;
    if (!timed) {
      write(dayKey(day));
      onclose();
      return;
    }
    write(within(`${dayKey(day)}T${at ?? timeOf(new Date(), seconds())}`, field.min, field.max));
  }

  function setTime(next: string) {
    if (!next) return;
    shown = nearest(picked ?? shown);
    typed = true;
    write(`${dayKey(shown)}T${next}`);
  }

  function settle() {
    if (!typed || !value || !field.isConnected) return;
    typed = false;
    const next = within(value, field.min, field.max);
    if (next !== value) write(next);
  }

  onDestroy(settle);

  function opens(by: 1 | -1) {
    const first = addMonths({ ...shown, d: 1 }, by);
    const day = nearest(first);
    return day.y === first.y && day.m === first.m;
  }

  async function turn(by: 1 | -1) {
    shown = nearest(addMonths(shown, by));
    await tick();
    if (!opens(by)) focusDay();
  }

  function focusDay() {
    grid?.querySelector<HTMLElement>('[tabindex="0"]')?.focus();
  }

  async function move(to: Day) {
    shown = nearest(to);
    await tick();
    focusDay();
  }

  function onkeydown(event: KeyboardEvent) {
    if (event.altKey || event.ctrlKey || event.metaKey) return;
    const into = (weekdayOf(shown) - (firstDay % 7) + 7) % 7;
    const to: Record<string, () => Day> = {
      ArrowLeft: () => addDays(shown, -1),
      ArrowRight: () => addDays(shown, 1),
      ArrowUp: () => addDays(shown, -7),
      ArrowDown: () => addDays(shown, 7),
      Home: () => addDays(shown, -into),
      End: () => addDays(shown, 6 - into),
      PageUp: () => addMonths(shown, event.shiftKey ? -12 : -1),
      PageDown: () => addMonths(shown, event.shiftKey ? 12 : 1)
    };
    const next = to[event.key];
    if (!next) return;
    event.preventDefault();
    void move(next());
  }
</script>

<div class="calendar">
  <div class="head">
    <span class="month" id="{uid}-month" aria-live="polite">{month}</span>
    <IconButton
      icon={ChevronLeft}
      size="sm"
      label="Previous month"
      disabled={!opens(-1)}
      onclick={() => turn(-1)}
    />
    <IconButton
      icon={ChevronRight}
      size="sm"
      label="Next month"
      disabled={!opens(1)}
      onclick={() => turn(1)}
    />
  </div>
  <div
    bind:this={grid}
    class="grid"
    role="grid"
    tabindex="-1"
    aria-labelledby="{uid}-month"
    {onkeydown}
  >
    <div class="week" role="row">
      {#each weeks[0] as day (weekdayOf(day))}
        <span class="weekday" role="columnheader" aria-label={formatDay(day, { weekday: 'long' })}
          >{formatDay(day, { weekday: 'narrow' })}</span
        >
      {/each}
    </div>
    {#each weeks as week (dayKey(week[0]))}
      <div class="week" role="row">
        {#each week as day (dayKey(day))}
          {@const key = dayKey(day)}
          <div role="gridcell" aria-selected={!!picked && dayKey(picked) === key}>
            <button
              type="button"
              class="day"
              class:day--out={day.m !== shown.m}
              class:day--today={key === dayKey(now)}
              class:day--on={!!picked && dayKey(picked) === key}
              aria-label={formatDay(day, { dateStyle: 'full' })}
              aria-current={key === dayKey(now) ? 'date' : undefined}
              tabindex={key === dayKey(shown) ? 0 : -1}
              data-autofocus={key === dayKey(shown) ? '' : undefined}
              disabled={!allowed(day)}
              onclick={() => pick(day)}>{day.d}</button
            >
          </div>
        {/each}
      </div>
    {/each}
  </div>
  {#if timed}
    <label class="time">
      <span>Time</span>
      <input
        type="time"
        class="ui-textbox ui-control ui-control--sm clock"
        step={field.step || undefined}
        value={time ?? ''}
        oninput={(event) => setTime(event.currentTarget.value)}
        onblur={settle}
        onkeydown={(event) => {
          if (event.key !== 'Enter') return;
          event.preventDefault();
          onclose();
        }}
      />
    </label>
  {/if}
  <div class="foot">
    {#if !field.required}
      <Button
        size="sm"
        variant="ghost"
        disabled={!value}
        onclick={() => {
          write('');
          onclose();
        }}>Clear</Button
      >
    {/if}
    <Button
      size="sm"
      disabled={!allowed(now)}
      onclick={() => pick(now, timed ? timeOf(new Date(), seconds()) : null)}
      >{timed ? 'Now' : 'Today'}</Button
    >
  </div>
</div>

<style>
  .calendar {
    display: grid;
    gap: var(--gap-related);
    width: 15.75rem;
    max-width: 100%;
    margin: 0 auto;
    padding: var(--space-1);
  }
  .head {
    display: flex;
    align-items: center;
    gap: var(--space-1);
  }
  .month {
    flex: 1;
    padding-left: var(--space-2);
    color: var(--text-default);
    font-size: var(--text-body);
    font-weight: var(--weight-medium);
    line-height: var(--lh-body);
  }
  .week {
    display: grid;
    grid-template-columns: repeat(7, 1fr);
    justify-items: center;
  }
  .weekday {
    padding-block: var(--space-1);
    color: var(--text-muted);
    font-size: var(--text-caption);
    line-height: var(--lh-caption);
  }
  .day {
    display: grid;
    place-items: center;
    width: 2rem;
    height: 2rem;
    padding: 0;
    border: none;
    border-radius: calc(var(--radius-control) * var(--corner-scale));
    corner-shape: var(--corner);
    background: none;
    color: var(--text-default);
    font: inherit;
    font-size: var(--text-callout);
    font-variant-numeric: tabular-nums;
    line-height: var(--lh-callout);
    cursor: pointer;
    transition: background-color var(--fade-color) var(--curve-out);
  }
  .day--out {
    color: var(--text-muted);
  }
  .day--today {
    color: var(--text-link);
    font-weight: var(--weight-semibold);
  }
  @media (hover: hover) and (pointer: fine) {
    .day:hover:not(:disabled) {
      background: color-mix(in oklab, var(--neutral-10) 8%, transparent);
    }
  }
  .day.day--on {
    background: var(--accent);
    color: var(--text-on-accent);
  }
  .day:focus-visible {
    outline: var(--focus-ring-width) solid var(--focus-ring-color);
    outline-offset: calc(var(--focus-ring-width) * -1);
  }
  .day--on:focus-visible {
    outline-offset: calc(var(--focus-ring-width) * -2);
    outline-color: var(--text-on-accent);
  }
  .day:disabled {
    opacity: 0.35;
    cursor: not-allowed;
  }
  .time {
    display: flex;
    align-items: center;
    justify-content: space-between;
    padding: var(--space-2) var(--space-2) 0;
    border-top: 1px solid var(--border-default);
    color: var(--text-default);
    font-size: var(--text-callout);
    line-height: var(--lh-callout);
  }
  .clock {
    height: var(--ctl-h);
    padding: 0 var(--ctl-pad);
    font: inherit;
    font-variant-numeric: tabular-nums;
  }
  .clock::-webkit-calendar-picker-indicator {
    display: none;
  }
  .foot {
    display: flex;
    justify-content: space-between;
  }
  .foot > :global(:only-child) {
    margin-left: auto;
  }
</style>
