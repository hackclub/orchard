<script lang="ts">
  import Icon from '../icons/Icon.svelte';
  import './internal/controls.css';
  import type { InputProps } from '../../contracts';
  import DatePicker from './internal/DatePicker.svelte';
  import { ids, useField } from './internal/field.svelte';
  import NumberSteps from './internal/NumberSteps.svelte';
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
  let picking = $state(false);
  const picks = $derived(!suffix && (rest.type === 'date' || rest.type === 'datetime-local'));
  const counts = $derived(!suffix && rest.type === 'number');

  function dateKeys(el: HTMLInputElement) {
    const ours = () =>
      picks && !el.disabled && !el.readOnly && matchMedia('(pointer: fine)').matches;
    const keydown = (event: KeyboardEvent) => {
      const asks =
        event.key === ' ' || event.key === 'F4' || (event.altKey && event.key === 'ArrowDown');
      if (!asks || !ours()) return;
      event.preventDefault();
      picking = true;
    };
    const click = (event: MouseEvent) => {
      if (ours()) event.preventDefault();
    };
    el.addEventListener('keydown', keydown);
    el.addEventListener('click', click);
    return () => {
      el.removeEventListener('keydown', keydown);
      el.removeEventListener('click', click);
    };
  }
</script>

{#snippet input(tipId: string | undefined, extra: string)}
  <input
    class="control ui-textbox ui-control ui-control--{size} control--{size} {extra}"
    class:control--short={width === 'short' && !icon && !suffix}
    class:control--lead={!!icon}
    class:control--suffix={!!suffix}
    class:control--trail={picks || counts}
    class:control--mono={mono}
    class:control--error={invalid}
    data-error={invalid || undefined}
    data-text-edge={icon ? `${size}-lead` : size}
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
    {@attach picks ? dateKeys : undefined}
  />
{/snippet}

{#snippet control(tipId?: string)}
  {#if icon || suffix || picks || counts}
    {@const Leading = icon}
    <span
      class="wrap ui-control ui-control--{size} {className}"
      class:wrap--short={width === 'short'}
    >
      {#if Leading}<span class="lead" aria-hidden="true"><Icon icon={Leading} size={15} /></span
        >{/if}
      {@render input(tipId, '')}
      {#if suffix}
        <span class="suffix" bind:offsetWidth={suffixWidth}>
          {#if typeof suffix === 'string'}{suffix}{:else}{@render suffix()}{/if}
        </span>
      {:else if picks}
        <DatePicker
          field={element}
          timed={rest.type === 'datetime-local'}
          disabled={!!rest.disabled || !!rest.readonly}
          bind:open={picking}
        />
      {:else if counts}
        <NumberSteps field={element} disabled={!!rest.disabled || !!rest.readonly} />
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
    height: var(--ctl-field-h);
    padding: 0 var(--ctl-field-pad);
    font: inherit;
    font-variation-settings: 'ROND' var(--rond);
    font-size: var(--ctl-text);
    line-height: var(--ctl-lh);
  }
  .control--sm {
    --ctl-radius: var(--radius-mark-sm);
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
  .control[type='number'] {
    appearance: textfield;
  }
  .control::-webkit-outer-spin-button,
  .control::-webkit-inner-spin-button {
    appearance: none;
    margin: 0;
  }
  .control::-webkit-calendar-picker-indicator {
    display: none;
  }
  .control::-webkit-datetime-edit-fields-wrapper {
    padding: 0;
  }
  @media (pointer: fine) {
    .control--trail {
      padding-right: var(--ctl-field-h);
    }
  }
  .control::placeholder {
    color: var(--text-muted);
  }
  @media (pointer: coarse) {
    .control {
      font-size: var(--text-touch);
    }
  }
</style>
