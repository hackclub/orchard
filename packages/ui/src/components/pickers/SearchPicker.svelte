<script lang="ts">
  import SelectTrigger from '../forms/SelectTrigger.svelte';
  import ListPanel from '../forms/internal/ListPanel.svelte';
  import SearchList from './internal/SearchList.svelte';
  import type { SearchPickerProps } from './types';

  let {
    value = $bindable(''),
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
    creatable = false,
    createLabel = (typed: string) => `Use “${typed}”`,
    oncreate = undefined,
    onchange = undefined,
    onclear = undefined,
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
  }: SearchPickerProps = $props();

  const typed = $derived(query.trim());
  const shown = $derived(
    options.find((option) => option.value === value)?.label ?? (value || null)
  );
  const showCreate = $derived(
    creatable &&
      !!typed &&
      !options.some((option) => option.value === typed || option.label === typed)
  );

  function set(next: string) {
    value = next;
    onchange?.(next);
  }

  function create(text: string) {
    value = text;
    oncreate?.(text);
    onchange?.(text);
  }
</script>

<ListPanel bind:open {placement} {size} {width} class="ui-picker" aria-label={label ?? placeholder}>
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
      onclear={onclear && value ? onclear : undefined}
    />
  {/snippet}
  {#snippet children()}
    <SearchList
      bind:open
      bind:query
      {size}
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
      chosen={(option) => option === value}
      create={showCreate ? createLabel(typed) : undefined}
      onpick={(option) => set(option.value)}
      oncreate={create}
    />
  {/snippet}
</ListPanel>
