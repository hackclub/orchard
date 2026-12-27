<script lang="ts">
  import { ui } from '../../config.svelte';
  import type { InputProps } from '../../contracts';
  import { ids, useField } from './internal/field.svelte';
  import Tip from './internal/Tip.svelte';

  let {
    value = $bindable(''),
    element = $bindable(null),
    error = false,
    icon = undefined,
    size = 'md',
    shape: _shape = 'rounded',
    suffix = undefined,
    mono = false,
    width = 'full',
    label = undefined,
    tooltip = undefined,
    class: className = '',
    ...rest
  }: InputProps = $props();

  const field = useField(
    () => rest.id as string | undefined,
    () => !!(label || rest['aria-label'] || rest['aria-labelledby'])
  );
  const invalid = $derived(error || field.invalid);
  let suffixWidth = $state(0);
</script>

{#snippet input(tipId: string | undefined, extra: string)}
  <input
    class="control control--{size} {extra}"
    class:control--short={width === 'short' && !icon && !suffix}
    class:control--lead={!!icon}
    class:control--suffix={!!suffix}
    class:control--mono={mono}
    class:control--error={error || (ui.refined && field.invalid)}
    aria-label={label}
    aria-invalid={invalid || undefined}
    aria-required={field.required}
    style:padding-right={suffix && suffixWidth
      ? `max(var(--space-12), calc(${suffixWidth}px + var(--space-4)))`
      : undefined}
    bind:value
    bind:this={element}
    {...rest}
    id={field.id}
    aria-describedby={ids(rest['aria-describedby'], field.describedby, tipId)}
  />
{/snippet}

{#snippet control(tipId?: string)}
  {#if icon || suffix}
    {@const Leading = icon}
    <span class="wrap {className}" class:wrap--short={width === 'short'}>
      {#if Leading}<span class="lead" aria-hidden="true"><Leading size={15} /></span>{/if}
      {@render input(tipId, '')}
      {#if suffix}
        <span class="suffix" bind:offsetWidth={suffixWidth}>
          {#if typeof suffix === 'string'}{suffix}{:else}{@render suffix()}{/if}
        </span>
      {/if}
    </span>
  {:else}
    {@render input(tipId, className)}
  {/if}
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
  .lead {
    position: absolute;
    top: 50%;
    left: var(--space-3);
    display: flex;
    color: var(--text-muted);
    transform: translateY(-50%);
    pointer-events: none;
  }
  .control {
    display: block;
    width: 100%;
    min-width: 0;
    height: var(--space-8);
    padding: 0 calc(var(--space-1) * 2.75);
    border: none;
    border-radius: calc(var(--radius-control) * var(--corner-scale));
    corner-shape: var(--corner);
    background: color-mix(in oklab, var(--neutral-10) 6%, transparent);
    box-shadow: inset 0 0 0 0.5px color-mix(in oklab, var(--neutral-10) 6%, transparent);
    color: var(--text-default);
    font-size: var(--text-body);
    transition:
      box-shadow var(--dur-fast) ease,
      background-color var(--dur-fast) ease;
  }
  .control--sm {
    height: calc(var(--space-1) * 7);
    border-radius: calc(var(--radius-control-sm) * var(--corner-scale));
    font-size: var(--text-callout);
  }
  .control--lg {
    height: var(--space-10);
    padding: 0 var(--space-3);
    border-radius: calc(var(--radius-control-lg) * var(--corner-scale));
    font-size: var(--text-headline);
  }
  .wrap--short,
  .control--short {
    max-width: calc(var(--space-16) * 3);
  }
  .control--mono {
    font-family: var(--font-mono);
    font-size: var(--text-callout);
  }
  .suffix {
    position: absolute;
    top: 50%;
    right: calc(var(--space-1) * 2.5);
    display: flex;
    align-items: center;
    gap: var(--space-1);
    color: var(--text-muted);
    font-size: var(--text-callout);
    transform: translateY(-50%);
  }
  .control--suffix {
    padding-right: var(--space-12);
  }
  .control--lead {
    padding-left: calc(var(--space-1) * 8.5);
  }
  .control::placeholder {
    color: var(--text-muted);
  }
  .control:hover:not(:disabled):not(:focus) {
    background: color-mix(in oklab, var(--neutral-10) 8%, transparent);
  }
  .control:focus {
    outline: var(--focus-ring-width) solid transparent;
    background: var(--bg-surface);
    box-shadow:
      inset 0 0 0 1px var(--accent-solid),
      0 0 0 3.5px color-mix(in oklab, var(--accent-solid) 22%, transparent);
  }
  .control--error,
  .control--error:hover:not(:focus) {
    background: color-mix(in oklab, var(--red-solid) 7%, transparent);
    box-shadow: inset 0 0 0 1px var(--red-6);
  }
  .control--error:focus {
    box-shadow:
      inset 0 0 0 1px var(--red-solid),
      0 0 0 3.5px color-mix(in oklab, var(--red-solid) 22%, transparent);
  }
  .control:disabled {
    opacity: 0.5;
    cursor: not-allowed;
  }
  @media (pointer: coarse) {
    .control {
      font-size: 1rem;
    }
  }
</style>
