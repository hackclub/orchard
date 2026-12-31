<script lang="ts">
  import './internal/controls.css';
  import type { FieldProps } from '../../contracts';
  import { provideField } from './internal/field.svelte';
  import { morphing, resize, reveal } from '../../motion/index';

  let {
    label = undefined,
    hint = undefined,
    error = undefined,
    for: htmlFor = undefined,
    required = false,
    layout = 'stack',
    split = false,
    group = false,
    messageAlign = undefined,
    class: className = '',
    children
  }: FieldProps = $props();

  const uid = $props.id();
  const field = provideField({
    uid,
    labelled: () => !!label,
    htmlFor: () => htmlFor,
    described: () => !!(error || hint),
    invalid: () => !!error,
    required: () => required,
    group: () => group
  });
  const grouping = $derived(
    group
      ? { role: 'group', 'aria-labelledby': field.labelId, 'aria-describedby': field.describedby }
      : {}
  );

  function leave(node: HTMLElement, params?: undefined, options?: Parameters<typeof morphing>[2]) {
    node.removeAttribute('role');
    return morphing(node, params, options);
  }

  function announce({ currentTarget: message }: Event & { currentTarget: HTMLElement }) {
    if (message.classList.contains('msg--error') && !message.inert)
      message.setAttribute('role', 'alert');
    else message.removeAttribute('role');
  }
</script>

{#snippet name()}
  {#if label}<svelte:element
      this={group ? 'span' : 'label'}
      class="label"
      id={field.labelId}
      for={group ? undefined : field.labelFor}
      >{label}{#if required}<span class="req" aria-hidden="true">*</span>{/if}</svelte:element
    >{/if}
{/snippet}

{#snippet message()}
  {#if error || hint}
    <div
      class="slot ui-field-hint"
      class:ui-field-hint--auto={!messageAlign && layout === 'stack' && !group}
      class:ui-field-hint--text={messageAlign === 'text' && layout === 'stack'}
      id={field.messageId}
      in:reveal
      out:reveal
    >
      <div class="lines" {@attach resize({ change: 'content' })}>
        {#key error || undefined}
          <p
            class="msg"
            class:msg--error={error}
            role={error ? 'alert' : undefined}
            in:morphing
            out:leave
            onintrostart={announce}
            onoutrostart={announce}
          >
            {#if error}{error}{:else if typeof hint === 'string'}{hint}{:else}{@render hint?.()}{/if}
          </p>
        {/key}
      </div>
    </div>
  {/if}
{/snippet}

{#if layout === 'row'}
  <div
    class="field field--row {className}"
    class:field--split={split}
    {...grouping}
    {@attach field.wireNative}
  >
    <div class="row-text">
      {@render name()}
      {@render message()}
    </div>
    <div class="row-control">{@render children()}</div>
  </div>
{:else}
  <div class="field ui-field {className}" {...grouping} {@attach field.wireNative}>
    {@render name()}
    {@render children()}
    {@render message()}
  </div>
{/if}

<style>
  .field {
    display: flex;
    flex-direction: column;
    gap: var(--gap-label);
    min-width: 0;
  }
  .label {
    user-select: none;
    font-size: var(--text-label);
    line-height: var(--lh-label);
    letter-spacing: var(--track-label);
    font-weight: var(--wt-label);
    color: var(--text-default);
  }
  .field--row {
    flex-direction: row;
    align-items: center;
    justify-content: space-between;
    gap: var(--space-4);
  }
  .row-text {
    display: flex;
    flex-direction: column;
    gap: var(--gap-hint);
    min-width: 0;
  }
  .row-control {
    flex-shrink: 0;
  }
  .field--split .row-control {
    flex: 0 0 61.8%;
    min-width: 0;
  }
  .req {
    margin-left: calc(var(--space-1) / 2);
    color: var(--status-error);
  }
  .msg :global(code) {
    font-family: var(--font-mono);
    font-size: var(--text-code-inline);
    color: var(--text-default);
  }
  .slot {
    min-width: 0;
  }
  .lines:has(> :global([data-leaving])) {
    position: relative;
  }
  .field:not(.field--row) > .slot {
    margin-top: calc(var(--gap-hint) - var(--gap-label));
  }
  .msg {
    font-size: var(--text-caption);
    line-height: var(--lh-caption);
    color: var(--text-muted);
  }
  .msg:global([data-leaving]) {
    position: absolute;
    inset: 0 0 auto;
  }
  .msg--error {
    color: var(--status-error);
  }
  .label,
  .msg {
    overflow-wrap: anywhere;
  }
</style>
