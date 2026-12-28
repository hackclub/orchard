<script lang="ts">
  import './internal/controls.css';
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
    class="control ui-textbox ui-control ui-control--{size} control--{size} {extra}"
    class:control--short={width === 'short' && !icon && !suffix}
    class:control--lead={!!icon}
    class:control--suffix={!!suffix}
    class:control--mono={mono}
    class:control--error={invalid}
    data-error={invalid || undefined}
    data-text-edge={icon ? `${size}-lead` : size}
    aria-label={label}
    aria-invalid={invalid || undefined}
    aria-required={field.required}
    style:padding-right={suffix && suffixWidth
      ? `calc(${suffixWidth}px + var(--ctl-pad) + var(--ctl-gap))`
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
    <span
      class="wrap ui-control ui-control--{size} {className}"
      class:wrap--short={width === 'short'}
    >
      {#if Leading}<span class="lead" aria-hidden="true"
          ><Leading size={size === 'lg' ? 20 : 16} strokeWidth={1.75} /></span
        >{/if}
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
    left: var(--ctl-pad-icon);
    z-index: 1;
    display: flex;
    color: var(--text-muted);
    transform: translateY(-50%);
    pointer-events: none;
  }
  .control {
    display: block;
    width: 100%;
    min-width: 0;
    height: var(--ctl-h);
    padding: 0 var(--ctl-pad);
    font: inherit;
    font-variation-settings: 'ROND' var(--rond);
    font-size: var(--ctl-text);
    line-height: var(--ctl-lh);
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
    right: var(--ctl-pad);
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
    padding-left: calc(var(--ctl-pad-icon) + var(--ctl-icon) + var(--ctl-gap));
  }
  .control::placeholder {
    color: var(--text-muted);
  }
  @media (pointer: coarse) {
    .control {
      font-size: 1rem;
    }
  }
</style>
