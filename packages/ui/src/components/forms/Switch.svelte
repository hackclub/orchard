<script lang="ts">
  import type { SwitchProps } from '../../contracts';
  import { ids, useField } from './internal/field.svelte';
  import Tip from './internal/Tip.svelte';
  import { lift } from '../../motion/index';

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
    data-lift="control"
    {@attach lift('control')}
  >
    <span class="hit" aria-hidden="true"></span>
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
    --press-scale: 1;
    --motion-also:
      background-color var(--fade-color) var(--curve-out),
      opacity var(--fade-color) var(--curve-out), box-shadow var(--fade-color) var(--curve-out);
    position: relative;
    flex-shrink: 0;
    width: calc(var(--space-1) * 9);
    height: calc(var(--thumb) + var(--inset) * 2);
    padding: 0;
    border: none;
    border-radius: var(--radius-pill);
    background-color: var(--switch-track, var(--neutral-5));
    box-shadow: var(--switch-well, none);
    cursor: pointer;
    vertical-align: middle;
  }
  .hit {
    position: absolute;
    inset: calc(var(--space-1) * -1.25) calc(var(--space-1) * -1);
  }
  .switch[aria-checked='true'] {
    background-color: var(--green-7);
    box-shadow: var(
      --switch-well,
      inset 0 0 0 1px color-mix(in oklab, var(--green-10) 30%, transparent)
    );
  }
  .switch[aria-invalid='true'] {
    box-shadow: 0 0 0 1.5px var(--status-error);
  }
  :global(html.contrast-high) .switch {
    --switch-track: var(--control-well);
    --switch-well: var(--depth-well);
  }
  :global(html.contrast-high) .switch[aria-invalid='true'] {
    box-shadow:
      var(--depth-well),
      0 0 0 1.5px var(--status-error);
  }
  @media (prefers-contrast: more) {
    .switch {
      --switch-track: var(--control-well);
      --switch-well: var(--depth-well);
    }
    .switch[aria-invalid='true'] {
      box-shadow:
        var(--depth-well),
        0 0 0 1.5px var(--status-error);
    }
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
    border-radius: 50%;
    background: var(--on-solid);
    box-shadow:
      0 1px 2px rgb(0 0 0 / 0.2),
      0 2px 6px rgb(0 0 0 / 0.1);
    transform-origin: left center;
    transition: transform calc(var(--spring-glide-duration) * var(--motion-move))
      var(--spring-glide);
    pointer-events: none;
  }
  .switch[aria-checked='true'] .thumb {
    transform: translateX(var(--travel));
    transform-origin: right center;
  }
  .switch:active:not(:disabled) .thumb {
    transform: scaleX(calc(1 + 0.15 * var(--motion-move)));
  }
  .switch[aria-checked='true']:active:not(:disabled) .thumb {
    transform: translateX(var(--travel)) scaleX(calc(1 + 0.15 * var(--motion-move)));
  }
  @media (pointer: coarse) {
    .hit {
      inset: -0.6875rem -0.25rem;
    }
  }
</style>
