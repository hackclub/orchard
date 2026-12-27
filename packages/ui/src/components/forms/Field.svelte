<script lang="ts">
  import type { FieldProps } from '../../contracts';
  import { provideField } from './internal/field.svelte';
  import { reveal } from '../../motion';

  let {
    label = undefined,
    hint = undefined,
    error = undefined,
    for: htmlFor = undefined,
    required = false,
    layout = 'stack',
    split = false,
    messageAlign = 'edge',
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
    required: () => required
  });
</script>

{#snippet name()}
  {#if label}<label class="label" id={field.labelId} for={field.labelFor}
      >{label}{#if required}<span class="req" aria-hidden="true">*</span>{/if}</label
    >{/if}
{/snippet}

{#snippet message()}
  {#if error || hint}
    <div
      class="slot"
      class:slot--text={messageAlign === 'text' && layout === 'stack'}
      id={field.messageId}
      in:reveal
      out:reveal
    >
      {#if error}
        <p class="msg msg--error" role="alert">{error}</p>
      {:else if hint}
        <p class="msg">
          {#if typeof hint === 'string'}{hint}{:else}{@render hint()}{/if}
        </p>
      {/if}
    </div>
  {/if}
{/snippet}

{#if layout === 'row'}
  <div class="field field--row {className}" class:field--split={split} {@attach field.wireNative}>
    <div class="row-text">
      {@render name()}
      {@render message()}
    </div>
    <div class="row-control">{@render children()}</div>
  </div>
{:else}
  <div class="field {className}" {@attach field.wireNative}>
    {@render name()}
    {@render children()}
    {@render message()}
  </div>
{/if}

<style>
  .field {
    display: flex;
    flex-direction: column;
    gap: calc(var(--space-1) * 1.5);
    min-width: 0;
  }
  .label {
    font-size: var(--text-callout);
    line-height: var(--lh-callout);
    font-weight: var(--weight-medium);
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
    gap: calc(var(--space-1) / 2);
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
    font-size: 0.95em;
    color: var(--text-default);
  }
  .slot {
    min-width: 0;
  }
  .slot--text {
    padding-inline-start: calc(var(--space-1) * 2.75);
  }
  .msg {
    font-size: var(--text-caption);
    line-height: var(--lh-caption);
    color: var(--text-muted);
  }
  .msg--error {
    color: var(--status-error);
  }
  :global(:where(html.ui-refined)) .label,
  :global(:where(html.ui-refined)) .msg {
    overflow-wrap: anywhere;
  }
</style>
