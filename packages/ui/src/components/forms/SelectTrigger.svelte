<script lang="ts" module>
  export type { SelectTriggerProps } from '../../contracts';
</script>

<script lang="ts">
  import Icon from '../icons/Icon.svelte';
  import { ChevronsUpDown, X } from '@lucide/svelte';
  import './internal/controls.css';
  import type { Snippet } from 'svelte';
  import type { SelectTriggerProps } from '../../contracts';
  import { arrive, depart, lift, morph, morphing, resize } from '../../motion/index';
  import { fullText } from './internal/clipped';
  import { ids, useField } from './internal/field.svelte';
  import Spinner from './internal/Spinner.svelte';
  import Tip from './internal/Tip.svelte';

  let {
    prefix = undefined,
    value = undefined,
    placeholder = 'Select',
    leading = undefined,
    open = false,
    loading = false,
    disabled = false,
    size = 'md',
    shape: _shape = 'rounded',
    block = false,
    mono = false,
    label = undefined,
    onclear = undefined,
    parts = undefined,
    tooltip = undefined,
    class: className = '',
    ...rest
  }: SelectTriggerProps & { parts?: Snippet } = $props();

  const uid = $props.id();
  const named = $derived(!!(label || rest['aria-label'] || rest['aria-labelledby']));
  const field = useField(
    () => rest.id as string | undefined,
    () => named
  );
  let trigger = $state<HTMLButtonElement | null>(null);
  const clearable = $derived(!!onclear && !!value && !disabled);

  function name({ currentTarget: word }: Event & { currentTarget: HTMLElement }) {
    if (word.inert) word.removeAttribute('id');
    else word.id = `${uid}-value`;
  }

  function clear() {
    onclear?.();
    trigger?.focus();
  }
</script>

{#snippet control(tipId?: string)}
  <span
    class="wrap ui-control ui-control--{size}"
    class:wrap--block={block}
    {@attach block ? undefined : resize({ axis: 'width', change: 'content' })}
  >
    <button
      bind:this={trigger}
      type="button"
      class="trigger ui-control ui-control--{size} trigger--{size} {className}"
      class:trigger--open={open}
      class:trigger--clearable={clearable}
      class:trigger--error={field.invalid}
      data-text-edge={leading ? `${size}-lead` : size}
      {disabled}
      aria-label={label}
      aria-busy={loading || undefined}
      aria-invalid={field.invalid || undefined}
      {...rest}
      id={field.id}
      aria-labelledby={named || !field.labelId
        ? ids(rest['aria-labelledby'])
        : ids(field.labelId, prefix && `${uid}-prefix`, `${uid}-value`)}
      aria-describedby={ids(rest['aria-describedby'], field.describedby, tipId)}
      data-lift="control"
      {@attach lift('control')}
    >
      {#if leading}<span class="leading" {@attach morph(() => value)}>{@render leading()}</span
        >{/if}
      {#if prefix}<span class="prefix" id="{uid}-prefix">{prefix}</span>{/if}
      <span
        class="value"
        class:value--empty={!value}
        class:value--mono={mono && !!value}
        {@attach tooltip ? undefined : fullText}
      >
        {#if parts && value}
          <span class="word" id="{uid}-value">{@render parts()}</span>
        {:else}
          {#key value || placeholder}
            <span
              class="word"
              id="{uid}-value"
              in:morphing
              out:morphing
              onintrostart={name}
              onoutrostart={name}>{value || placeholder}</span
            >
          {/key}
        {/if}
      </span>
      <span class="chev ui-swap">
        {#if loading}
          <span in:arrive={{ change: 'content' }} out:depart={{ change: 'content' }}
            ><Spinner size={13} /></span
          >
        {:else}
          <span in:arrive={{ change: 'content' }} out:depart={{ change: 'content' }}
            ><Icon icon={ChevronsUpDown} size={14} /></span
          >
        {/if}
      </span>
    </button>
    {#if clearable}
      <span class="end" in:arrive out:depart>
        <button
          type="button"
          class="clear"
          aria-label="Clear"
          onclick={clear}
          data-lift="control"
          {@attach lift('control')}><Icon icon={X} size={13} /></button
        >
      </span>
    {/if}
  </span>
{/snippet}

{#if tooltip}
  <Tip text={tooltip} {block}>{#snippet children(tipId)}{@render control(tipId)}{/snippet}</Tip>
{:else}
  {@render control()}
{/if}

<style>
  .wrap {
    position: relative;
    display: inline-flex;
    min-width: 0;
    max-width: 100%;
  }
  .wrap--block {
    display: flex;
    width: 100%;
  }
  .wrap > .trigger {
    flex: 1 1 auto;
  }
  .wrap--block > .trigger {
    --ctl-radius: var(--radius-field);
    border-radius: calc(var(--ctl-r) * var(--corner-scale));
    corner-shape: var(--corner);
  }
  .wrap--block > .trigger--sm {
    --ctl-radius: var(--radius-mark-sm);
  }
  .trigger {
    --motion-also:
      background-color var(--fade-color) var(--curve-out),
      opacity var(--fade-color) var(--curve-out);
    --lift-wash: 0;
    --lift-shadow: none;
    --press-scale: 1;
    display: inline-flex;
    align-items: center;
    gap: var(--space-2);
    min-width: 0;
    max-width: 100%;
    height: var(--ctl-field-h);
    padding: 0 var(--space-2) 0 calc(var(--space-1) * 2.5);
    border: none;
    border-radius: var(--ctl-r);
    corner-shape: var(--corner-capsule);
    background-color: var(--bg-raised);
    box-shadow: var(--shadow-raised);
    color: var(--text-default);
    font: inherit;
    font-variation-settings: 'ROND' var(--rond);
    font-size: var(--ctl-text);
    line-height: var(--ctl-lh);
    text-align: left;
    cursor: pointer;
  }
  .trigger--sm {
    padding: 0 calc(var(--space-1) * 1.5) 0 var(--space-2);
  }
  .trigger--lg {
    padding: 0 calc(var(--space-1) * 2.5) 0 var(--space-3);
  }
  .trigger.trigger--clearable {
    padding-right: calc(var(--space-1) * 7);
  }
  .trigger--open:not(:disabled) {
    background-color: var(--bg-hover);
  }
  @media (hover: hover) and (pointer: fine) {
    .trigger:hover:not(:disabled) {
      background-color: var(--bg-hover);
    }
  }
  .trigger:active:not(:disabled) {
    background-color: var(--bg-active);
  }
  .trigger:active:not(:disabled) :is(.prefix, .value) {
    color: var(--text-default);
  }
  .trigger--error {
    box-shadow: inset 0 0 0 1px var(--status-error);
  }
  .trigger:focus-visible,
  .trigger--error:focus-visible {
    outline: var(--focus-ring-width) solid var(--focus-ring-color);
    outline-offset: var(--focus-ring-offset);
    box-shadow: none;
  }
  .trigger:disabled {
    opacity: 0.5;
    cursor: not-allowed;
  }
  .leading {
    --status-success-solid: var(--status-success);
    --status-warning-solid: var(--status-warning);
    --status-error-solid: var(--status-error);
    --status-info-solid: var(--status-info);
    --status-progress-solid: var(--status-progress);
    --status-deploy-solid: var(--status-deploy);
    --tile-r-max: var(--radius-tile-sm);
    display: inline-flex;
    flex-shrink: 0;
  }
  .prefix {
    flex-shrink: 0;
    color: var(--text-muted);
  }
  .value {
    display: grid;
    min-width: 0;
    overflow: hidden;
    font-weight: var(--weight-medium);
    white-space: nowrap;
    transition: color var(--fade-color) var(--curve-out);
  }
  .word {
    grid-area: 1 / 1;
    min-width: 0;
    overflow: hidden;
    text-overflow: ellipsis;
  }
  .value--mono {
    font-feature-settings: var(--font-features-ident);
    --rond: var(--rond-ident);
    font-weight: var(--weight-regular);
  }
  .value--empty,
  .trigger:global(.trigger--plain) .value {
    font-weight: var(--weight-regular);
  }
  .value--empty {
    color: var(--text-muted);
  }
  .chev {
    margin-left: auto;
    color: var(--text-muted);
  }
  .end {
    position: absolute;
    top: 50%;
    right: var(--space-1);
    z-index: 1;
    display: flex;
    translate: 0 -50%;
  }
  .clear {
    --motion-also: color var(--fade-color) var(--curve-out);
    --lift-shadow: none;
    --lift-wash: var(--wash-hover);
    position: relative;
    display: grid;
    place-items: center;
    width: var(--space-5);
    height: var(--space-5);
    padding: 0;
    border: none;
    border-radius: var(--radius-pill);
    background: none;
    color: var(--text-muted);
    cursor: pointer;
  }
  .clear:focus-visible {
    outline: var(--focus-ring-width) solid var(--focus-ring-color);
    outline-offset: calc(var(--focus-ring-width) * -1);
  }
  @media (hover: hover) and (pointer: fine) {
    .clear:hover {
      color: var(--text-default);
    }
  }
  @media (pointer: coarse) {
    .end::before {
      content: '';
      position: absolute;
      inset: calc(var(--space-1) * -3) calc(var(--space-1) * -2);
    }
  }
  :global(html.contrast-high) .trigger:disabled {
    background: var(--neutral-2);
    box-shadow: none;
    color: var(--text-faint);
    opacity: 1;
  }
  :global(html.contrast-high) .trigger:disabled :is(.value, .prefix, .chev) {
    color: var(--text-faint);
  }
  @media (prefers-contrast: more) {
    :global(html:root) .trigger:disabled {
      background: var(--neutral-2);
      box-shadow: none;
      color: var(--text-faint);
      opacity: 1;
    }
    :global(html:root) .trigger:disabled :is(.value, .prefix, .chev) {
      color: var(--text-faint);
    }
  }
</style>
