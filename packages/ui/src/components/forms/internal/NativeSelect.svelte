<script lang="ts">
  import Icon from '../../icons/Icon.svelte';
  import { ChevronsUpDown } from '@lucide/svelte';
  import './controls.css';
  import { untrack } from 'svelte';
  import type { SelectProps } from '../../../contracts';
  import { ids, useField } from './field.svelte';
  import { withHandlers } from './handlers';
  import Options, { type ListOption } from './Options.svelte';
  import Tip from './Tip.svelte';

  const OPENS = [' ', 'Enter', 'ArrowDown', 'ArrowUp', 'F4'];
  const TAP_SLOP = 10;

  let {
    value = $bindable(''),
    size = 'md',
    shape: _shape = 'rounded',
    label = undefined,
    tooltip = undefined,
    class: className = '',
    children,
    ...rest
  }: SelectProps = $props();

  const named = $derived(label ?? (rest['aria-label'] as string | undefined));
  const field = useField(
    () => rest.id as string | undefined,
    () => !!(named || rest['aria-labelledby'])
  );
  let select = $state<HTMLSelectElement>();
  let open = $state(false);
  let at = $state('');
  let list = $state.raw<ListOption[]>([]);
  let found = new Map<string, HTMLOptionElement>();
  let tap: { x: number; y: number } | null = null;

  const groupOf = (option: HTMLOptionElement) =>
    option.parentElement instanceof HTMLOptGroupElement ? option.parentElement : undefined;

  function read() {
    if (!select) return;
    found = new Map();
    at = '';
    const next: ListOption[] = [];
    for (const option of select.options) {
      const group = groupOf(option);
      const label = option.label.trim();
      let key = `:${option.value}`;
      while (found.has(key)) key += `:${label}`;
      found.set(key, option);
      if (option.index === select.selectedIndex) at = key;
      if (option.hidden || (option.disabled && !option.value)) continue;
      next.push({
        value: key,
        label,
        disabled: option.disabled || !!group?.disabled,
        group: group?.label
      });
    }
    list = next;
  }

  $effect(() => {
    if (!open || !select) return;
    void value;
    untrack(read);
    const changes = new MutationObserver(read);
    changes.observe(select, {
      childList: true,
      subtree: true,
      characterData: true,
      attributes: true
    });
    return () => changes.disconnect();
  });

  function pick({ value: key }: ListOption) {
    read();
    const option = found.get(key);
    if (!select || !option || key === at) return;
    if (option.disabled || groupOf(option)?.disabled) return;
    select.selectedIndex = option.index;
    at = key;
    for (const type of ['input', 'change'])
      select.dispatchEvent(new Event(type, { bubbles: true }));
  }

  function keydown(e: KeyboardEvent, pass: (e: KeyboardEvent) => void) {
    if (open) return pass(e);
    if (!OPENS.includes(e.key) || e.ctrlKey || e.metaKey) return;
    e.preventDefault();
    read();
    open = true;
  }

  function hold(e: Event) {
    if (!e.cancelable) return;
    e.preventDefault();
    select?.focus();
  }

  function touchstart(e: TouchEvent) {
    const [touch] = e.touches;
    tap = e.touches.length === 1 ? { x: touch.clientX, y: touch.clientY } : null;
  }

  function touchmove(e: TouchEvent) {
    const [touch] = e.touches;
    if (tap && Math.hypot(touch.clientX - tap.x, touch.clientY - tap.y) > TAP_SLOP) tap = null;
  }

  function touchend(e: TouchEvent) {
    const tapped = !!tap && e.cancelable;
    tap = null;
    if (e.cancelable) e.preventDefault();
    if (!tapped) return;
    select?.focus();
    select?.click();
  }

  function own(props: Record<string, unknown>) {
    const { onclick, onkeydown, popovertarget: _, ...kept } = props;
    return withHandlers(rest, {
      ...kept,
      onmousedown: hold,
      ontouchstart: touchstart,
      ontouchmove: touchmove,
      ontouchend: touchend,
      ontouchcancel: () => (tap = null),
      onkeydown: (e: KeyboardEvent) => keydown(e, onkeydown as (e: KeyboardEvent) => void),
      onclick: (e: MouseEvent) => {
        read();
        (onclick as (e: MouseEvent) => void)(e);
      }
    });
  }
</script>

{#snippet control(tipId?: string)}
  <Options
    bind:open
    value={at}
    options={list}
    {size}
    disabled={rest.disabled}
    label={named}
    labelledby={rest['aria-labelledby'] as string | undefined}
    onpick={pick}
  >
    {#snippet trigger(props)}
      <span class="wrap {className}">
        <select
          bind:this={select}
          class="select ui-control ui-control--{size} select--{size}"
          class:select--error={field.invalid || rest['aria-invalid'] === true}
          data-text-edge={size}
          aria-label={label}
          aria-invalid={field.invalid || undefined}
          aria-required={field.required}
          bind:value
          {...own(props)}
          id={field.id}
          aria-describedby={ids(rest['aria-describedby'], field.describedby, tipId)}
        >
          {@render children?.()}
        </select>
        <span class="chev"><Icon icon={ChevronsUpDown} size={14} /></span>
      </span>
    {/snippet}
  </Options>
{/snippet}

{#if tooltip}
  <Tip text={tooltip} block>{#snippet children(tipId)}{@render control(tipId)}{/snippet}</Tip>
{:else}
  {@render control()}
{/if}

<style>
  .wrap {
    position: relative;
    display: block;
    min-width: 0;
  }
  .select {
    --ctl-radius: var(--radius-field);
    display: block;
    width: 100%;
    height: var(--ctl-field-h);
    padding: 0 var(--space-8) 0 calc(var(--space-1) * 2.5);
    border: none;
    border-radius: calc(var(--ctl-r) * var(--corner-scale));
    corner-shape: var(--corner);
    background-color: var(--bg-raised);
    box-shadow: var(--shadow-raised);
    color: var(--text-default);
    font: inherit;
    font-variation-settings: 'ROND' var(--rond);
    font-size: var(--ctl-text);
    line-height: var(--ctl-lh);
    text-overflow: ellipsis;
    appearance: none;
    cursor: pointer;
    transition:
      background-color var(--fade-color) var(--curve-out),
      box-shadow var(--hover-out) var(--curve-out),
      opacity var(--fade-color) var(--curve-out);
  }
  @media (hover: hover) and (pointer: fine) {
    .select:hover:not(:disabled) {
      background-color: var(--bg-hover);
    }
  }
  .select[aria-expanded='true']:not(:disabled) {
    background-color: var(--bg-hover);
  }
  .select:active:not(:disabled) {
    background-color: var(--bg-active);
  }
  .select.select--error {
    box-shadow: inset 0 0 0 1px var(--status-error);
  }
  .select:focus-visible,
  .select.select--error:focus-visible {
    outline: var(--focus-ring-width) solid var(--focus-ring-color);
    outline-offset: var(--focus-ring-offset);
    box-shadow: none;
  }
  .select:disabled {
    opacity: 0.5;
    cursor: not-allowed;
  }
  .chev {
    position: absolute;
    top: 50%;
    right: var(--space-2);
    display: flex;
    color: var(--text-muted);
    transform: translateY(-50%);
    pointer-events: none;
    transition: opacity var(--fade-color) var(--curve-out);
  }
  .select:disabled + .chev {
    opacity: 0.5;
  }
  @media (pointer: coarse) {
    .select {
      font-size: var(--text-touch);
    }
  }
  :global(html.contrast-high) .select:disabled {
    background: var(--neutral-2);
    box-shadow: none;
    color: var(--text-faint);
    opacity: 1;
  }
  :global(html.contrast-high) .select:disabled + .chev {
    color: var(--text-faint);
    opacity: 1;
  }
  @media (prefers-contrast: more) {
    :global(html:root) .select:disabled {
      background: var(--neutral-2);
      box-shadow: none;
      color: var(--text-faint);
      opacity: 1;
    }
    :global(html:root) .select:disabled + .chev {
      color: var(--text-faint);
      opacity: 1;
    }
  }
</style>
