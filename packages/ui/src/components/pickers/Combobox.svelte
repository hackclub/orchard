<script lang="ts">
  import Icon from '../icons/Icon.svelte';
  import '../overlays/overlays.css';
  import './pickers.css';
  import '../forms/internal/controls.css';
  import '../forms/internal/list.css';
  import { untrack } from 'svelte';
  import { Combobox } from 'melt/builders';
  import { ownIds } from '../overlays/own-ids';
  import { Check, ChevronsUpDown, CornerDownLeft, Search, X } from '@lucide/svelte';
  import RowBones from '../content/RowBones.svelte';
  import Spinner from '../content/Spinner.svelte';
  import { floating } from '../forms/internal/floating';
  import { presence } from '../forms/internal/presence.svelte';
  import { PlacementLock } from '../overlays/placement.svelte';
  import { arrive, depart, grow, lift } from '../../motion/index';
  import type { ComboboxProps } from './types';

  const CREATE = '__ui-combobox-create__';

  let {
    value = $bindable(''),
    query = $bindable(''),
    options,
    placeholder = 'Search',
    label = undefined,
    ariaLabelledby = undefined,
    icon = Search,
    disabled = false,
    loading = false,
    size = 'md',
    empty = 'No matches',
    creatable = false,
    createLabel = (q: string) => `Use “${q}”`,
    trailing = undefined,
    leading = undefined,
    class: className = '',
    onchange = undefined,
    oncreate = undefined,
    onclear = undefined
  }: ComboboxProps = $props();

  const MANY = 200;
  let field = $state<HTMLElement>();
  const lock: PlacementLock = new PlacementLock(
    () => 'bottom-start',
    () => combo.open
  );

  const uid = $props.id();
  const combo: Combobox<string> = new Combobox<string>({
    value: () => value || undefined,
    onValueChange: (next) => {
      if (next === CREATE) return;
      value = next ?? '';
      if (!value && onclear) onclear();
      else onchange?.(value);
    },
    inputValue: () => query,
    onInputValueChange: (next) => {
      query = next;
    },
    forceVisible: () => presented.current(),
    floatingConfig: () => floating(lock)
  });
  combo.ids = ownIds(combo.ids, uid);

  const presented = presence(() => combo.open);

  const selectedLabel = $derived(options.find((o) => o.value === value)?.label ?? '');

  $effect(() => {
    const text = selectedLabel;
    const open = combo.open;
    untrack(() => {
      if (open) return;
      if (!text && creatable) return;
      if (combo.inputValue !== text) combo.inputValue = text;
    });
  });

  const typed = $derived(combo.touched ? combo.inputValue.trim() : '');
  const needle = $derived(typed.toLowerCase());
  const filtered = $derived(
    needle
      ? options.filter(({ label, value, description }) =>
          [label, value, description].some((text) => text?.toLowerCase().includes(needle))
        )
      : options
  );
  const createText = $derived(query.trim());
  type View = { rows: typeof options; typed: string; create: string; checks: boolean };
  let last: View | undefined;
  const view = $derived.by(() => {
    if (!combo.open && last) return last;
    const offered = creatable && !!createText && !options.some((o) => o.value === createText);
    last = { rows: filtered, typed, create: offered ? createText : '', checks: !!value };
    return last;
  });
  const clearable = $derived(!!onclear && !!(value || query) && !loading && !disabled);

  function create() {
    const text = createText;
    combo.open = false;
    oncreate?.(text);
  }
</script>

<div
  bind:this={field}
  class="field ui-control ui-control--{size} field--{size} {className}"
  class:field--open={combo.open}
  class:field--disabled={disabled}
>
  {#if icon}
    {@const Lead = icon}
    <span class="lead" aria-hidden="true" data-disabled={disabled || undefined}
      ><Icon icon={Lead} size={size === 'lg' ? 16 : 14} /></span
    >
  {/if}
  <input
    {...combo.input}
    class="control ui-textbox ui-control ui-control--{size}"
    data-text-edge={icon ? `${size}-lead` : size}
    class:control--bare={!icon}
    {placeholder}
    {disabled}
    aria-label={label}
    aria-labelledby={ariaLabelledby}
    aria-busy={loading || undefined}
    aria-activedescendant={combo.open && combo.highlighted
      ? combo.getOptionId(combo.highlighted)
      : undefined}
    autocomplete="off"
    spellcheck={false}
  />
  {#if loading}
    <span
      class="end end--static"
      aria-hidden="true"
      in:arrive={{ change: 'content' }}
      out:depart={{ change: 'content' }}><Spinner size={16} /></span
    >
  {:else if clearable}
    <span class="end" in:arrive={{ change: 'content' }} out:depart={{ change: 'content' }}>
      <button
        type="button"
        class="ui-inset"
        aria-label="Clear"
        onclick={() => onclear?.()}
        data-lift="control"
        {@attach lift('control')}
      >
        <Icon icon={X} size={14} />
      </button>
    </span>
  {:else}
    <span class="end" in:arrive={{ change: 'content' }} out:depart={{ change: 'content' }}>
      <button
        {...combo.trigger}
        type="button"
        class="ui-inset"
        tabindex="-1"
        aria-label="Show options"
        {disabled}
        data-lift="control"
        {@attach lift('control')}
      >
        <Icon icon={ChevronsUpDown} size={14} />
      </button>
    </span>
  {/if}
</div>

<div
  {...combo.content}
  class="ui-surface ui-list ui-list--match ui-combo ui-control ui-control--{size}"
  data-many={view.rows.length >= MANY || undefined}
  aria-label={label}
  aria-labelledby={ariaLabelledby}
  {@attach lock.attach}
  {@attach grow({
    open: () => combo.open,
    trigger: () => field,
    kind: 'menu',
    onclosed: presented.closed
  })}
>
  <div class="ui-list-body">
    {#if view.create}
      <div
        {...combo.getOption(CREATE, createLabel(view.create), create)}
        class="ui-dropdown-option"
      >
        {#if view.checks}<span class="ui-dropdown-check" aria-hidden="true"></span>{/if}
        <span class="ui-dropdown-icon"><Icon icon={CornerDownLeft} text="body" /></span>
        <span class="ui-dropdown-option-main">
          <span class="ui-dropdown-text">{createLabel(view.create)}</span>
        </span>
      </div>
    {/if}
    {#each view.rows as option (option.value)}
      <div
        {...option.disabled
          ? { role: 'option', 'aria-disabled': true, 'aria-selected': false }
          : combo.getOption(option.value, option.label)}
        class="ui-dropdown-option"
        class:ui-dropdown-option--rich={!!option.description}
        class:ui-dropdown-option--selected={combo.isSelected(option.value)}
      >
        {#if view.checks}
          <span class="ui-dropdown-check" aria-hidden="true">
            {#if combo.isSelected(option.value)}<Icon icon={Check} text="body" />{/if}
          </span>
        {/if}
        {#if leading}
          <span class="ui-dropdown-icon">{@render leading(option)}</span>
        {:else if option.icon}
          {@const Glyph = option.icon}
          <span class="ui-dropdown-icon"><Icon icon={Glyph} text="body" /></span>
        {/if}
        <span class="ui-dropdown-option-main">
          <span class="ui-dropdown-text">
            {#if option.mono}<code class="ui-dropdown-mono">{option.label}</code
              >{:else}{option.label}{/if}
          </span>
          {#if option.description}
            <span class="ui-dropdown-option-desc">{option.description}</span>
          {/if}
        </span>
        {#if trailing}<span class="ui-picker-trail">{@render trailing(option)}</span>{/if}
      </div>
    {:else}
      {#if loading && !view.create}
        <RowBones />
      {:else if !view.create}
        <div class="ui-dropdown-empty" role="presentation">
          {#if typeof empty === 'string'}
            <span class="empty-text"
              >{empty}{#if view.typed}&nbsp;for “{view.typed}”{/if}</span
            >
          {:else}
            {@render empty(view.typed)}
          {/if}
        </div>
      {/if}
    {/each}
  </div>
</div>

<style>
  .field {
    position: relative;
    display: block;
    min-width: 0;
  }
  .lead {
    position: absolute;
    top: 50%;
    left: var(--ctl-pad-icon);
    z-index: 1;
    display: flex;
    justify-content: center;
    width: var(--ctl-icon);
    color: var(--text-faint);
    transform: translateY(-50%);
    pointer-events: none;
  }
  .control {
    display: block;
    width: 100%;
    min-width: 0;
    height: var(--ctl-h);
    padding: 0 calc(var(--ctl-h) + var(--space-1)) 0
      calc(var(--ctl-pad-icon) + var(--ctl-icon) + var(--ctl-gap));
    font: inherit;
    font-variation-settings: 'ROND' var(--rond);
    font-size: var(--ctl-text);
    line-height: var(--ctl-lh);
    text-overflow: ellipsis;
  }
  .field--lg .control {
    font-size: var(--text-body);
    line-height: var(--lh-body);
  }
  .control--bare {
    padding-left: var(--ctl-pad);
  }
  .control::placeholder {
    color: var(--text-faint);
  }
  .end {
    position: absolute;
    top: var(--space-1);
    right: var(--space-1);
    display: flex;
  }
  .end .ui-inset {
    border-radius: calc(
      max(var(--radius-floor), var(--radius-field) - var(--space-1)) * var(--corner-scale)
    );
    corner-shape: var(--corner);
    color: var(--text-faint);
  }
  .end .ui-inset > :global(.ui-icon) {
    width: calc(var(--space-4) - var(--space-1) / 2);
    height: calc(var(--space-4) - var(--space-1) / 2);
  }
  .field--open .end .ui-inset {
    background: var(--float-hover);
    color: var(--text-default);
  }
  .end--static {
    align-items: center;
    justify-content: center;
    width: calc(var(--ctl-h) - var(--space-2));
    height: calc(var(--ctl-h) - var(--space-2));
    color: var(--text-faint);
    pointer-events: none;
  }
  .field--disabled .control,
  .field--disabled .ui-inset {
    cursor: not-allowed;
  }
  .empty-text {
    display: block;
    text-box: trim-both cap alphabetic;
  }
</style>
