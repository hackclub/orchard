<script lang="ts">
  import { CalendarRange } from '@lucide/svelte';
  import { untrack } from 'svelte';
  import Button from '../forms/Button.svelte';
  import Field from '../forms/Field.svelte';
  import Input from '../forms/Input.svelte';
  import SegmentedControl from '../forms/SegmentedControl.svelte';
  import Popover from '../overlays/Popover.svelte';
  import { CHART_RANGES } from './chart-data';
  import type { RangePickerProps } from './types';

  let {
    options = CHART_RANGES,
    value = $bindable(null),
    from = undefined,
    to = undefined,
    custom = true,
    label = 'Time range',
    onchange = undefined,
    oncustom = undefined,
    class: className = ''
  }: RangePickerProps = $props();

  const uid = $props.id();
  let open = $state(false);
  let start = $state('');
  let end = $state('');

  const chosen = $derived(options.some((option) => option.value === value) ? value! : '');
  const picked = $derived({ from: new Date(start).getTime(), to: new Date(end).getTime() });
  const valid = $derived(picked.to > picked.from);
  const wrong = $derived(!!start && !!end && !valid);

  const local = (t: number) => {
    const date = new Date(t);
    return new Date(t - date.getTimezoneOffset() * 60_000).toISOString().slice(0, 16);
  };

  $effect(() => {
    if (!open) return;
    untrack(() => {
      if (from !== undefined) start = local(from);
      if (to !== undefined) end = local(to);
    });
  });

  function choose(next: string) {
    value = next;
    onchange?.(next);
  }

  function apply(close: () => void) {
    if (!valid) return;
    value = null;
    oncustom?.(picked.from, picked.to);
    close();
  }
</script>

<div class="picker {className}">
  <SegmentedControl
    {label}
    size="sm"
    options={options.map((option) => ({
      value: option.value,
      label: option.label,
      tip: option.name
    }))}
    value={chosen}
    onchange={choose}
  />
  {#if custom}
    <Popover bind:open placement="bottom-end" label="Custom range">
      {#snippet trigger(props)}
        <Button
          {...props}
          size="sm"
          variant={chosen ? 'ghost' : 'secondary'}
          icon={CalendarRange}
          label="Custom range"
          tooltip="Custom range"
        />
      {/snippet}
      {#snippet children({ close })}
        <form
          class="form"
          onsubmit={(event) => {
            event.preventDefault();
            apply(close);
          }}
        >
          <Field label="From" for="{uid}-from">
            <Input id="{uid}-from" size="sm" type="datetime-local" bind:value={start} />
          </Field>
          <Field
            label="To"
            for="{uid}-to"
            error={wrong ? 'Pick a time after the start' : undefined}
          >
            <Input id="{uid}-to" size="sm" type="datetime-local" bind:value={end} error={wrong} />
          </Field>
          <Button type="submit" size="sm" variant="primary" disabled={!valid}>Show range</Button>
        </form>
      {/snippet}
    </Popover>
  {/if}
</div>

<style>
  .picker {
    display: flex;
    align-items: center;
    gap: var(--space-1);
    min-width: 0;
  }
  .form {
    display: grid;
    gap: var(--gap-row);
    width: 15rem;
    padding: var(--space-4);
  }
</style>
