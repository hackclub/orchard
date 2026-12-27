<script lang="ts">
  import { ui } from '../../../config.svelte';
  import type { SelectProps } from '../../../contracts';
  import { ids, useField } from './field.svelte';
  import Glyph from './Glyph.svelte';
  import Tip from './Tip.svelte';

  let {
    value = $bindable(''),
    size = 'md',
    shape = 'rounded',
    label = undefined,
    tooltip = undefined,
    class: className = '',
    children,
    ...rest
  }: SelectProps = $props();

  const field = useField(
    () => rest.id as string | undefined,
    () => !!(label || rest['aria-label'] || rest['aria-labelledby'])
  );
</script>

{#snippet control(tipId?: string)}
  <span class="wrap {className}">
    <select
      class="select select--{size}"
      class:select--capsule={shape === 'capsule'}
      class:select--error={ui.refined && (field.invalid || rest['aria-invalid'] === true)}
      aria-label={label}
      aria-invalid={field.invalid || undefined}
      aria-required={field.required}
      bind:value
      {...rest}
      id={field.id}
      aria-describedby={ids(rest['aria-describedby'], field.describedby, tipId)}
    >
      {@render children?.()}
    </select>
    <span class="chev"><Glyph name="chevrons" /></span>
  </span>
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
    height: var(--space-8);
    padding: 0 var(--space-8) 0 calc(var(--space-1) * 2.5);
    border: none;
    border-radius: calc(var(--radius-control) * var(--corner-scale));
    corner-shape: var(--corner);
    background: var(--bg-raised);
    box-shadow: var(--shadow-raised);
    color: var(--text-default);
    font: inherit;
    font-variation-settings: 'ROND' var(--rond);
    font-size: var(--text-body);
    appearance: none;
    cursor: pointer;
    transition: background-color var(--dur-fast) ease;
  }
  .select--sm {
    height: calc(var(--space-1) * 7);
    font-size: var(--text-callout);
  }
  .select--lg {
    height: calc(var(--space-1) * 9);
    font-size: var(--text-headline);
  }
  .select--capsule {
    border-radius: var(--radius-pill);
    corner-shape: round;
  }
  .select:hover:not(:disabled) {
    background: var(--bg-hover);
  }
  .select--error {
    box-shadow: inset 0 0 0 1px var(--red-6);
  }
  .select:focus-visible {
    outline: var(--focus-ring-width) solid transparent;
    box-shadow:
      inset 0 0 0 1px var(--accent),
      0 0 0 3px var(--focus-ring);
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
    color: var(--text-faint);
    transform: translateY(-50%);
    pointer-events: none;
  }
  :global(:where(html.ui-refined)) .select {
    text-overflow: ellipsis;
  }
  :global(:where(html.ui-refined)) .chev {
    color: var(--text-muted);
  }
  :global(:where(html.ui-refined)) .select:disabled + .chev {
    opacity: 0.5;
  }
</style>
