<script lang="ts">
  import type { ToggleRowProps } from '../../contracts';
  import Tip from './internal/Tip.svelte';
  import Switch from './Switch.svelte';

  let {
    checked = $bindable(false),
    label,
    hint = null,
    disabled = false,
    onchange = undefined,
    class: className = '',
    tooltip = undefined
  }: ToggleRowProps = $props();

  const id = $props.id();
</script>

{#snippet control(tipId?: string)}
  <div class="row {className}" class:row--disabled={disabled}>
    <label class="info" for={id}>
      <span class="label">{label}</span>
      {#if hint}<span class="hint" id="{id}-hint">{hint}</span>{/if}
    </label>
    <Switch
      {id}
      {label}
      bind:checked
      {disabled}
      aria-describedby={[hint ? `${id}-hint` : '', tipId ?? ''].filter(Boolean).join(' ') ||
        undefined}
      onchange={() => onchange?.()}
    />
  </div>
{/snippet}

{#if tooltip}
  <Tip text={tooltip} block>{#snippet children(tipId)}{@render control(tipId)}{/snippet}</Tip>
{:else}
  {@render control()}
{/if}

<style>
  .row {
    display: flex;
    align-items: center;
    justify-content: space-between;
    gap: var(--space-4);
    width: 100%;
  }
  .row--disabled {
    opacity: var(--opacity-disabled);
    cursor: not-allowed;
  }
  .info {
    user-select: none;
    display: flex;
    flex-direction: column;
    gap: calc(var(--space-1) / 2);
    min-width: 0;
    cursor: pointer;
  }
  .label {
    font-size: var(--text-body);
    line-height: var(--lh-body);
    font-weight: var(--weight-medium);
    color: var(--text-default);
  }
  .hint {
    font-size: var(--text-callout);
    line-height: var(--lh-callout);
    color: var(--text-muted);
  }
  .label,
  .hint {
    transition: opacity var(--fade-color) var(--curve-out);
    overflow-wrap: anywhere;
  }
  .row--disabled .info {
    cursor: not-allowed;
  }
  :global(html.contrast-high) .row--disabled {
    opacity: 1;
  }
  :global(html.contrast-high) .row--disabled :is(.label, .hint) {
    color: var(--text-faint);
  }
  @media (prefers-contrast: more) {
    :global(html:root) .row--disabled {
      opacity: 1;
    }
    :global(html:root) .row--disabled :is(.label, .hint) {
      color: var(--text-faint);
    }
  }
</style>
