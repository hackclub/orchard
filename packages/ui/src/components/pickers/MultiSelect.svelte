<script lang="ts">
  import type { DropdownOption } from '../../contracts';
  import SelectTrigger from '../forms/SelectTrigger.svelte';
  import Popover from '../overlays/Popover.svelte';
  import SearchList from './internal/SearchList.svelte';
  import type { MultiSelectProps } from './types';

  let {
    values = $bindable([]),
    query = $bindable(''),
    open = $bindable(false),
    options,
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

  const selected = $derived(
    values.map(
      (value) => options.find((option) => option.value === value) ?? { value, label: value }
    )
  );
  const shown = $derived(selected.length ? summary(selected) : null);

  function set(next: string[]) {
    values = next;
    onchange?.(next);
  }

  function toggle({ value }: DropdownOption) {
    set(values.includes(value) ? values.filter((other) => other !== value) : [...values, value]);
  }
</script>

<Popover
  bind:open
  {placement}
  sameWidth={!width}
  class="ui-popover--menu ui-picker"
  label={label ?? placeholder}
  style={width ? `width: ${width}` : undefined}
>
  {#snippet trigger(props, isOpen)}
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
  {#snippet children()}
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
</Popover>
