<script lang="ts">
  import { swap } from './motion.svelte';
  import type { SettingRowProps } from './types';

  let {
    label,
    hint = undefined,
    for: htmlFor = undefined,
    wide = false,
    stack = false,
    children
  }: SettingRowProps = $props();
</script>

<div class="setting" class:setting--wide={wide} class:setting--stack={stack}>
  <div class="info">
    {#if htmlFor}
      <label class="label" for={htmlFor}>{label}</label>
    {:else}
      <span class="label">{label}</span>
    {/if}
    {#if hint}
      <span class="hint" {@attach swap(() => hint)}
        >{#if typeof hint === 'string'}{hint}{:else}{@render hint()}{/if}</span
      >
    {/if}
  </div>
  <div class="control">{@render children()}</div>
</div>

<style>
  .setting {
    display: flex;
    flex-wrap: wrap;
    align-items: center;
    justify-content: space-between;
    gap: var(--gap-control) var(--gap-field);
    min-width: 0;
  }
  .info {
    display: flex;
    flex: 1 1 6rem;
    flex-direction: column;
    gap: var(--gap-hint);
    min-width: 0;
    overflow-wrap: anywhere;
  }
  .label {
    user-select: none;
    font-size: var(--text-body);
    line-height: var(--lh-body);
    font-weight: var(--weight-medium);
    color: var(--text-default);
  }
  .hint {
    font-size: var(--text-footnote);
    line-height: var(--lh-footnote);
    color: var(--text-muted);
  }
  .hint :global(code) {
    font-family: var(--font-mono);
    font-size: var(--text-code-inline);
    line-height: 1;
    color: var(--text-default);
  }
  .control {
    display: flex;
    flex-shrink: 0;
    align-items: center;
    justify-content: flex-end;
    --swatch-align: end;
    --swatch-wrap: balance;
    gap: var(--gap-control);
    min-width: 0;
    max-width: 61.8%;
    margin-left: auto;
  }
  .setting--wide .control {
    flex: 0 0 61.8%;
  }
  .setting--wide .control > :global(*) {
    flex: 1 1 auto;
    min-width: 0;
  }
  .setting--stack {
    flex-wrap: nowrap;
    flex-direction: column;
    align-items: stretch;
    gap: var(--gap-label);
  }
  .setting--stack .info {
    flex-basis: auto;
  }
  .setting--stack .control {
    --swatch-align: start;
    --swatch-wrap: wrap;
    margin-left: 0;
    flex: 1 1 auto;
    justify-content: stretch;
    max-width: none;
  }
  .setting--stack .control > :global(*) {
    flex: 1 1 auto;
    min-width: 0;
  }
  @container (max-width: 34rem) {
    .setting:not(.setting--stack, .setting--wide) .info {
      flex-basis: 9rem;
    }
    .setting:not(.setting--stack, .setting--wide) .control {
      max-width: 100%;
    }
    .setting--wide {
      flex-wrap: nowrap;
      flex-direction: column;
      align-items: stretch;
      gap: var(--gap-label);
    }
    .setting--wide .info {
      flex-basis: auto;
    }
    .setting--wide .control {
      margin-left: 0;
      flex-basis: auto;
      max-width: none;
    }
  }
</style>
