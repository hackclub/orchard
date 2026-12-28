<script lang="ts">
  import { MediaQuery } from 'svelte/reactivity';
  import type { DropdownOption } from '../../contracts';
  import ListPanel from '../forms/internal/ListPanel.svelte';
  import { widen } from '../forms/internal/widen';
  import SelectTrigger from '../forms/SelectTrigger.svelte';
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
    summary = undefined,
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

  const NAMED = 2;
  const narrow = new MediaQuery('width < 48rem', false);
  const seen = new Map<string, DropdownOption>();
  let body = $state<HTMLElement>();
  let height = $state<number>();

  const selected = $derived.by(() => {
    for (const option of options) seen.set(option.value, option);
    return values.map((value) => seen.get(value) ?? { value, label: labels[value] ?? value });
  });
  const listed = $derived(!summary && selected.length > 0 && selected.length <= NAMED);
  const shown = $derived.by(() => {
    if (!selected.length) return null;
    if (summary) return summary(selected);
    return selected.length > NAMED
      ? `${selected.length} selected`
      : selected.map((option) => option.label).join(', ');
  });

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

{#snippet parts()}
  <span class="parts">
    {#each selected as option, i (option.value)}
      <span class="part" in:widen out:widen
        >{option.label}{#if i < selected.length - 1},&nbsp;{/if}</span
      >
    {/each}
  </span>
{/snippet}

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
    parts={listed ? parts : undefined}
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
    size={narrow.current ? 'md' : size}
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
  <ListPanel
    bind:open
    {placement}
    {size}
    {width}
    class="ui-picker"
    aria-label={label ?? placeholder}
    trigger={control}
  >
    {@render list()}
  </ListPanel>
{/if}

<style>
  .parts {
    display: flex;
    min-width: 0;
    overflow: hidden;
  }
  .part {
    min-width: 1.5rem;
    overflow: hidden;
    text-overflow: ellipsis;
  }
</style>
