<script lang="ts">
  import { MediaQuery } from 'svelte/reactivity';
  import type { DropdownOption } from '../../contracts';
  import SelectTrigger from '../forms/SelectTrigger.svelte';
  import Popover from '../overlays/Popover.svelte';
  import Sheet from '../overlays/Sheet.svelte';
  import SearchList from './internal/SearchList.svelte';
  import type { MultiSelectProps } from './types';

  let {
    values = $bindable([]),
    query = $bindable(''),
    open = $bindable(false),
    options,
    labels = {},
    placeholder = 'Select',
    prefix = undefined,
    searchPlaceholder = 'Search',
    label = undefined,
    loading = false,
    searching = false,
    filter = true,
    clearable = false,
    summary = (selected: DropdownOption[]) =>
      selected.length > 2
        ? `${selected.length} selected`
        : selected.map((option) => option.label).join(', '),
    onchange = undefined,
    empty = 'Nothing found',
    size = 'md',
    disabled = false,
    mono = false,
    width = undefined,
    placement = 'bottom-start',
    block = false,
    leading = undefined,
    optionLeading = undefined,
    trailing = undefined,
    footer = undefined
  }: MultiSelectProps = $props();

  const narrow = new MediaQuery('width < 48rem', false);
  const seen = new Map<string, DropdownOption>();
  let body = $state<HTMLElement>();
  let height = $state<number>();

  const selected = $derived.by(() => {
    for (const option of options) seen.set(option.value, option);
    return values.map((value) => seen.get(value) ?? { value, label: labels[value] ?? value });
  });
  const shown = $derived(selected.length ? summary(selected) : null);

  $effect.pre(() => {
    if (!query) height = undefined;
    else height ??= body?.offsetHeight;
  });

  function set(next: string[]) {
    values = next;
    onchange?.(next);
  }

  function toggle({ value }: DropdownOption) {
    set(values.includes(value) ? values.filter((other) => other !== value) : [...values, value]);
  }
</script>

{#snippet control(props: Record<string, unknown>, isOpen: boolean)}
  <SelectTrigger
    {...props}
    {prefix}
    {placeholder}
    {size}
    {disabled}
    {leading}
    {block}
    {mono}
    label={label ? `${label}: ${shown ?? placeholder}` : undefined}
    value={shown}
    open={isOpen}
    loading={loading && !isOpen}
    onclear={clearable && values.length ? () => set([]) : undefined}
  />
{/snippet}

{#snippet list()}
  <SearchList
    bind:open
    bind:query
    multiple
    {options}
    {label}
    {loading}
    {searching}
    {filter}
    {empty}
    {mono}
    {trailing}
    {footer}
    leading={optionLeading}
    placeholder={searchPlaceholder}
    chosen={(value) => values.includes(value)}
    onpick={toggle}
  />
{/snippet}

{#if narrow.current}
  {@render control(
    { 'aria-haspopup': 'dialog', 'aria-expanded': open, onclick: () => (open = true) },
    open
  )}
  <Sheet bind:open side="bottom" title={label ?? placeholder} class="ui-picker-sheet">
    <div class="ui-picker-body" bind:this={body} style:height={height && `${height}px`}>
      {@render list()}
    </div>
  </Sheet>
{:else}
  <Popover
    bind:open
    {placement}
    sameWidth={!width}
    class="ui-popover--menu ui-picker"
    label={label ?? placeholder}
    style={width ? `width: ${width}` : undefined}
    trigger={control}
  >
    {@render list()}
  </Popover>
{/if}
