<script lang="ts">
  import Icon from '../../icons/Icon.svelte';
  import '../pickers.css';
  import type { Snippet } from 'svelte';
  import { Check, Plus, Search } from '@lucide/svelte';
  import type { DropdownOption, Size } from '../../../contracts';
  import Input from '../../forms/Input.svelte';
  import Spinner from '../../content/Spinner.svelte';
  import type { PickerEmpty } from '../types';
  import { matching, nextEnabled } from './match';

  let {
    options,
    query = $bindable(''),
    open = $bindable(false),
    chosen,
    multiple = false,
    size = 'md',
    label = undefined,
    placeholder,
    loading,
    searching,
    filter,
    empty,
    mono,
    create = undefined,
    onpick,
    oncreate = undefined,
    leading = undefined,
    trailing = undefined,
    footer = undefined
  }: {
    options: DropdownOption[];
    query?: string;
    open?: boolean;
    chosen: (value: string) => boolean;
    multiple?: boolean;
    size?: Size;
    label?: string;
    placeholder: string;
    loading: boolean;
    searching: boolean;
    filter: boolean;
    empty: PickerEmpty;
    mono: boolean;
    create?: string;
    onpick: (option: DropdownOption) => void;
    oncreate?: (typed: string) => void;
    leading?: Snippet<[DropdownOption]>;
    trailing?: Snippet<[DropdownOption]>;
    footer?: Snippet<[{ close: () => void }]>;
  } = $props();

  const CREATE = '\u0000create';
  const MANY = 200;
  const uid = $props.id();

  let moved = $state<string | null>(null);
  let wasOpen = false;

  const typed = $derived(query.trim());
  let last: { rows: DropdownOption[]; typed: string } | undefined;
  const view = $derived.by(() => {
    if (!open && last) return last;
    last = {
      rows: [
        ...(create ? [{ value: CREATE, label: create }] : []),
        ...(filter ? matching(options, typed) : options)
      ],
      typed
    };
    return last;
  });
  const rows = $derived(view.rows);
  const picked = $derived(options.some((option) => chosen(option.value)));

  const active = $derived.by(() => {
    const kept = moved === null ? -1 : rows.findIndex((row) => row.value === moved);
    if (kept >= 0 && !rows[kept].disabled) return kept;
    const at = typed || multiple ? -1 : rows.findIndex((row) => chosen(row.value));
    return at >= 0 ? at : nextEnabled(rows, 0, 1);
  });

  const optionId = (at: number) => `${uid}-opt-${at}`;

  function reveal() {
    document.getElementById(optionId(active))?.scrollIntoView({ block: 'nearest' });
  }

  $effect(() => {
    if (open && !wasOpen) {
      moved = null;
      requestAnimationFrame(reveal);
    }
    if (!open && wasOpen) query = '';
    wasOpen = open;
  });

  $effect(() => {
    void typed;
    moved = null;
  });

  function pick(at: number) {
    const row = rows[at];
    if (!row || row.disabled) return;
    moved = row.value;
    if (row.value === CREATE) oncreate?.(typed);
    else onpick(row);
    if (!multiple) open = false;
  }

  function onkeydown(e: KeyboardEvent) {
    if (e.isComposing) return;
    if (e.key === 'ArrowDown' || e.key === 'ArrowUp') {
      e.preventDefault();
      if (!rows.length) return;
      const step = e.key === 'ArrowDown' ? 1 : -1;
      moved = rows[nextEnabled(rows, active + step, step)]?.value ?? null;
      requestAnimationFrame(reveal);
    } else if (e.key === 'Enter') {
      e.preventDefault();
      if (!loading) pick(active);
    } else if (e.key === 'Escape') {
      e.preventDefault();
      if (query) {
        e.stopPropagation();
        query = '';
      } else open = false;
    }
  }
</script>

{#snippet busy()}<Spinner size={16} label="Searching" />{/snippet}

<div class="ui-picker-head">
  <Input
    bind:value={query}
    icon={Search}
    {size}
    {placeholder}
    aria-label={placeholder}
    suffix={searching ? busy : undefined}
    autocomplete="off"
    spellcheck="false"
    role="combobox"
    data-autofocus
    aria-controls="{uid}-list"
    aria-expanded="true"
    aria-autocomplete="list"
    aria-activedescendant={!loading && rows[active] ? optionId(active) : undefined}
    {onkeydown}
  />
</div>
<div
  class="ui-picker-list"
  class:ui-picker-list--unpicked={!picked && !multiple}
  id="{uid}-list"
  data-many={rows.length >= MANY || undefined}
  role="listbox"
  aria-label={label ?? placeholder}
  aria-multiselectable={multiple || undefined}
  aria-busy={loading || undefined}
>
  {#if loading}
    <div class="ui-dropdown-empty" role="presentation"><Spinner size={16} label="Loading" /></div>
  {:else}
    {#each rows as row, i (row.value)}
      {@const on = row.value !== CREATE && chosen(row.value)}
      <button
        type="button"
        id={optionId(i)}
        role="option"
        tabindex="-1"
        aria-selected={on}
        disabled={row.disabled}
        class="ui-dropdown-option"
        class:ui-dropdown-option--rich={!!row.description}
        data-highlighted={i === active || undefined}
        onpointermove={() => {
          if (!row.disabled) moved = row.value;
        }}
        onpointerdown={(e) => {
          if (multiple) e.preventDefault();
        }}
        onclick={() => pick(i)}
      >
        {#if multiple}
          <span class="ui-picker-box" data-checked={on || undefined} aria-hidden="true">
            <Icon icon={Check} text="micro" weight="semibold" />
          </span>
        {:else}
          <span class="ui-dropdown-check" aria-hidden="true">
            {#if row.value === CREATE}<Icon icon={Plus} text="body" />{:else if on}<Icon
                icon={Check}
                text="body"
              />{/if}
          </span>
        {/if}
        {#if row.value !== CREATE && leading}
          <span class="ui-dropdown-icon">{@render leading(row)}</span>
        {:else if row.icon}
          {@const Glyph = row.icon}
          <span class="ui-dropdown-icon"><Icon icon={Glyph} text="body" /></span>
        {/if}
        <span class="ui-dropdown-option-main">
          <span class="ui-dropdown-text" class:ui-dropdown-mono={mono || row.mono}>{row.label}</span
          >
          {#if row.description}<span class="ui-dropdown-option-desc">{row.description}</span>{/if}
        </span>
        {#if trailing && row.value !== CREATE}
          <span class="ui-picker-trail">{@render trailing(row)}</span>
        {/if}
      </button>
    {:else}
      <div class="ui-dropdown-empty" role="presentation">
        {#if typeof empty === 'string'}{empty}{#if view.typed}&nbsp;for “{view.typed}”{/if}{:else}{@render empty(
            view.typed
          )}{/if}
      </div>
    {/each}
  {/if}
</div>
{#if footer}
  <div class="ui-picker-foot">{@render footer({ close: () => (open = false) })}</div>
{/if}
