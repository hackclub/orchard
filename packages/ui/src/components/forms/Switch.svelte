<script lang="ts">
  import type { SwitchProps } from '../../contracts';
  import { ids, useField } from './internal/field.svelte';
  import Tip from './internal/Tip.svelte';

  let {
    checked = $bindable(false),
    disabled = false,
    label = undefined,
    id = undefined,
    onchange = undefined,
    class: className = '',
    tooltip = undefined,
    'aria-label': ariaLabel = undefined,
    'aria-describedby': describedby = undefined
  }: SwitchProps & { 'aria-describedby'?: string } = $props();

  const field = useField(
    () => id,
    () => !!(ariaLabel || label)
  );

  function toggle() {
    checked = !checked;
    onchange?.(checked);
  }
</script>

{#snippet control(tipId?: string)}
  <button
    type="button"
    role="switch"
    id={field.id}
    class="switch {className}"
    aria-checked={checked}
    aria-label={ariaLabel ?? label}
    aria-invalid={field.invalid || undefined}
    aria-required={field.required}
    aria-describedby={ids(describedby, field.describedby, tipId)}
    {disabled}
    onclick={toggle}
  >
    <span class="thumb"></span>
  </button>
{/snippet}

{#if tooltip}
  <Tip text={tooltip}>{#snippet children(tipId)}{@render control(tipId)}{/snippet}</Tip>
{:else}
  {@render control()}
{/if}

<style>
  .switch {
    --inset: calc(var(--space-1) / 2);
    --thumb: calc(var(--space-1) * 4.5);
    --travel: calc(var(--space-1) * 3.5);
    position: relative;
    flex-shrink: 0;
    width: calc(var(--space-1) * 9);
    height: calc(var(--thumb) + var(--inset) * 2);
    padding: 0;
    border: none;
    border-radius: var(--radius-pill);
    background: var(--neutral-5);
    cursor: pointer;
    transition: background-color var(--dur-base) ease;
  }
  :global(:where(html.ui-refined)) .switch::after {
    content: '';
    position: absolute;
    inset: calc(var(--space-1) * -1.25) calc(var(--space-1) * -1);
  }
  .switch[aria-checked='true'] {
    background: var(--green-7);
  }
  :global(:where(html.ui-refined)) .switch[aria-invalid='true'] {
    box-shadow: 0 0 0 1.5px var(--red-solid);
  }
  .switch:focus-visible {
    outline: var(--focus-ring-width) solid var(--focus-ring-color);
    outline-offset: var(--focus-ring-offset);
  }
  .switch:disabled {
    opacity: 0.4;
    cursor: not-allowed;
  }
  .thumb {
    position: absolute;
    top: var(--inset);
    left: var(--inset);
    width: var(--thumb);
    height: var(--thumb);
    border-radius: var(--radius-pill);
    background: white;
    box-shadow:
      0 1px 2px rgb(0 0 0 / 0.2),
      0 2px 6px rgb(0 0 0 / 0.1);
    transition: transform var(--spring-glide-duration) var(--spring-glide);
  }
  .switch[aria-checked='true'] .thumb {
    transform: translateX(var(--travel));
  }
  .switch:active:not(:disabled) .thumb {
    transform: scaleX(1.15);
    transform-origin: left center;
  }
  .switch[aria-checked='true']:active:not(:disabled) .thumb {
    transform: translateX(var(--travel)) scaleX(1.15);
    transform-origin: right center;
  }
  :global(:where(html.ui-refined)) .switch {
    vertical-align: middle;
  }
</style>
