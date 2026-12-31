<script lang="ts">
  import Icon from '../icons/Icon.svelte';
  import './overlays.css';
  import type { DropdownOption, DropdownProps } from '../../contracts';
  import { useFieldLabel } from '../forms/internal/field.svelte';
  import SelectTrigger from '../forms/SelectTrigger.svelte';
  import Glyph from './Glyph.svelte';
  import Popover from './Popover.svelte';
  import RowBones from '../content/RowBones.svelte';
  import { tip } from './tip.svelte';

  let {
    value = $bindable(''),
    options,
    placeholder = 'Select…',
    id = undefined,
    disabled = false,
    placement = 'bottom-start',
    onchange = undefined,
    icon = undefined,
    trigger: custom = undefined,
    size = 'md',
    shape = 'rounded',
    list = 'panel',
    loading = false,
    mono = false,
    ariaLabel = undefined,
    ariaLabelledby = undefined,
    tooltip = undefined,
    class: className = ''
  }: DropdownProps = $props();

  const uid = $props.id();
  const fieldLabel = useFieldLabel();
  const base = $derived(id ?? uid);
  const listClass = $derived(
    list === 'control'
      ? `ui-popover--menu ui-popover--control ui-popover--${size}`
      : 'ui-popover--menu'
  );

  let open = $state(false);
  let active = $state(-1);
  let wasOpen = false;

  const selectedIndex = $derived(options.findIndex((o) => o.value === value));
  const selected = $derived(selectedIndex >= 0 ? options[selectedIndex] : null);

  function firstEnabled(from: number, step: 1 | -1) {
    const n = options.length;
    for (let k = 0; k < n; k++) {
      const i = (((from + step * k) % n) + n) % n;
      if (!options[i].disabled) return i;
    }
    return -1;
  }

  $effect(() => {
    if (open && !wasOpen) {
      active = selectedIndex >= 0 ? selectedIndex : firstEnabled(0, 1);
      requestAnimationFrame(reveal);
    }
    wasOpen = open;
  });

  function optionId(i: number) {
    return `${base}-opt-${i}`;
  }

  function reveal() {
    const option = document.getElementById(optionId(active));
    const list = option?.closest('.ui-float-body');
    if (!option || !list) return;
    const room = list.getBoundingClientRect();
    const box = option.getBoundingClientRect();
    if (box.top < room.top) list.scrollTop -= room.top - box.top;
    else if (box.bottom > room.bottom) list.scrollTop += box.bottom - room.bottom;
  }

  function pick(option: DropdownOption) {
    if (option.disabled) return;
    value = option.value;
    onchange?.(option.value);
    open = false;
  }

  function onTriggerKeydown(e: KeyboardEvent) {
    if (disabled) return;
    if (e.key === 'ArrowDown' || e.key === 'ArrowUp') {
      e.preventDefault();
      open = true;
    }
  }

  function onListKeydown(e: KeyboardEvent) {
    if (e.key === 'Tab') {
      e.preventDefault();
      return;
    }
    if (e.metaKey || e.ctrlKey || e.altKey) return;
    let next = -1;
    if (e.key === 'ArrowDown') next = firstEnabled(active + 1, 1);
    else if (e.key === 'ArrowUp')
      next = firstEnabled(active < 0 ? options.length - 1 : active - 1, -1);
    else if (e.key === 'Home') next = firstEnabled(0, 1);
    else if (e.key === 'End') next = firstEnabled(options.length - 1, -1);
    else if (e.key === 'Enter' || e.key === ' ') {
      e.preventDefault();
      if (active >= 0) pick(options[active]);
      return;
    } else if (e.key.length === 1 && /\S/.test(e.key)) {
      const key = e.key.toLowerCase();
      const n = options.length;
      for (let k = 1; k <= n; k++) {
        const i = (active + k) % n;
        if (!options[i].disabled && options[i].label.toLowerCase().startsWith(key)) {
          next = i;
          break;
        }
      }
    }
    if (next < 0) return;
    e.preventDefault();
    active = next;
    reveal();
  }
</script>

{#snippet glyph(option: DropdownOption)}
  {#if icon}
    <span class="ui-dropdown-icon">{@render icon(option.value)}</span>
  {:else if option.icon}
    {@const Mark = option.icon}
    <span class="ui-dropdown-icon"><Icon icon={Mark} text="body" /></span>
  {/if}
{/snippet}

{#snippet selectedGlyph()}
  {#if selected}{@render glyph(selected)}{/if}
{/snippet}

{#snippet text(option: DropdownOption)}
  {#if option.mono}<code class="ui-dropdown-mono">{option.label}</code>{:else}{option.label}{/if}
{/snippet}

<Popover
  bind:open
  {placement}
  sameWidth
  class={listClass}
  role="listbox"
  aria-label={ariaLabel}
  aria-labelledby={ariaLabelledby ?? (ariaLabel ? undefined : fieldLabel())}
  aria-describedby={options.length === 0 ? `${base}-note` : undefined}
  aria-activedescendant={open && active >= 0 ? optionId(active) : undefined}
  onkeydown={onListKeydown}
>
  {#snippet trigger(props, isOpen)}
    {#if custom}
      {@render custom(
        {
          ...props,
          id: base,
          'aria-haspopup': 'listbox',
          'aria-expanded': isOpen,
          onkeydown: onTriggerKeydown
        },
        isOpen,
        selected
      )}
    {:else}
      <SelectTrigger
        {...props}
        block
        id={base}
        {size}
        {shape}
        {disabled}
        open={isOpen}
        {loading}
        mono={mono || selected?.mono}
        value={selected?.label}
        {placeholder}
        leading={selected && (icon || selected.icon) ? selectedGlyph : undefined}
        aria-label={ariaLabel ? `${ariaLabel}: ${selected?.label ?? placeholder}` : undefined}
        aria-labelledby={ariaLabelledby}
        class={className}
        {@attach tip(tooltip)}
        aria-haspopup="listbox"
        aria-expanded={isOpen}
        onkeydown={onTriggerKeydown}
      />
    {/if}
  {/snippet}
  {#snippet children()}
    <div class="ui-dropdown-list" role="presentation">
      {#if options.length === 0}
        <div id="{base}-note" role="presentation">
          {#if loading}
            <RowBones />
          {:else}
            <p class="ui-dropdown-note">No options</p>
          {/if}
        </div>
      {/if}
      {#each options as option, i (option.value)}
        <button
          type="button"
          id={optionId(i)}
          role="option"
          tabindex="-1"
          aria-selected={option.value === value}
          aria-disabled={option.disabled || undefined}
          disabled={option.disabled}
          class="ui-dropdown-option"
          class:ui-dropdown-option--rich={!!option.description}
          class:ui-dropdown-option--selected={option.value === value}
          data-highlighted={i === active || undefined}
          onpointermove={() => {
            if (!option.disabled) active = i;
          }}
          onclick={() => pick(option)}
        >
          <span class="ui-dropdown-check" aria-hidden="true">
            {#if option.value === value}<Glyph name="check" weight="medium" />{/if}
          </span>
          {@render glyph(option)}
          <span class="ui-dropdown-option-main">
            <span class="ui-dropdown-text">{@render text(option)}</span>
            {#if option.description}
              <span class="ui-dropdown-option-desc">{option.description}</span>
            {/if}
          </span>
        </button>
      {/each}
    </div>
  {/snippet}
</Popover>
