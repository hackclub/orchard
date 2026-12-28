<script lang="ts">
  import './controls.css';
  import type { SelectProps } from '../../../contracts';
  import { ids, useField } from './field.svelte';
  import Glyph from './Glyph.svelte';
  import { withHandlers } from './handlers';
  import Options, { type ListOption } from './Options.svelte';
  import Tip from './Tip.svelte';

  const OPENS = [' ', 'Enter', 'ArrowDown', 'ArrowUp', 'F4'];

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

  function read() {
    if (!select) return;
    at = String(select.selectedIndex);
    list = [...select.options].flatMap((option, index) => {
      const group = option.parentElement;
      const grouped = group instanceof HTMLOptGroupElement;
      if (option.hidden || (option.disabled && !option.value)) return [];
      return {
        value: String(index),
        label: option.label.trim(),
        disabled: option.disabled || (grouped && group.disabled),
        group: grouped ? group.label : undefined
      };
    });
  }

  function pick(option: ListOption) {
    if (!select || option.value === at) return;
    select.selectedIndex = Number(option.value);
    at = option.value;
    for (const type of ['input', 'change'])
      select.dispatchEvent(new Event(type, { bubbles: true }));
  }

  function keydown(e: KeyboardEvent) {
    if (!OPENS.includes(e.key) || e.ctrlKey || e.metaKey) return;
    e.preventDefault();
    read();
    open = true;
  }

  function hold(e: Event) {
    if (!e.cancelable) return;
    e.preventDefault();
    select?.focus();
    if (e.type === 'touchend') select?.click();
  }

  function own(props: Record<string, unknown>) {
    const { onclick, popovertarget: _, ...kept } = props;
    return withHandlers(rest, {
      ...kept,
      onmousedown: hold,
      ontouchend: hold,
      onkeydown: keydown,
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
        <span class="chev"><Glyph name="chevrons" size={16} /></span>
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
    display: block;
    width: 100%;
    height: var(--ctl-h);
    padding: 0 calc(var(--ctl-pad-icon) + 1rem + var(--ctl-gap)) 0 var(--ctl-pad);
    border: none;
    border-radius: var(--ctl-r);
    corner-shape: var(--corner);
    background-color: var(--bg-raised);
    box-shadow: var(--shadow-raised);
    color: var(--text-default);
    font: inherit;
    font-variation-settings: 'ROND' var(--rond);
    font-size: var(--ctl-text);
    font-weight: var(--weight-medium);
    line-height: var(--ctl-lh);
    text-overflow: ellipsis;
    appearance: none;
    cursor: pointer;
    transition:
      background-color var(--fade-color) var(--curve-out),
      box-shadow var(--spring-lift-duration) var(--spring-lift),
      opacity var(--fade-color) var(--curve-out);
  }
  @media (hover: hover) and (pointer: fine) {
    .select:hover:not(:disabled) {
      background-color: color-mix(in oklab, var(--neutral-10) 7%, var(--bg-raised));
      box-shadow:
        0 0 0 1px var(--ctl-edge-strong),
        0 1px 2px rgb(0 0 0 / 0.04);
    }
  }
  .select:is([aria-expanded='true'], :focus-visible):not(:disabled) {
    background-color: color-mix(in oklab, var(--neutral-10) 7%, var(--bg-raised));
    box-shadow:
      0 0 0 1px var(--ctl-edge-strong),
      0 1px 2px rgb(0 0 0 / 0.04);
  }
  .select:active:not(:disabled) {
    background-color: color-mix(in oklab, var(--neutral-10) 11%, var(--bg-raised));
  }
  .select.select--error {
    box-shadow: 0 0 0 1px var(--red-solid);
  }
  .select:focus-visible {
    outline: var(--focus-ring-width) solid var(--focus-ring-color);
    outline-offset: var(--focus-ring-offset);
  }
  .select:disabled {
    opacity: 0.5;
    cursor: not-allowed;
  }
  .chev {
    position: absolute;
    top: 50%;
    right: 0;
    display: flex;
    margin-right: 0.5rem;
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
      font-size: 1rem;
    }
  }
</style>
