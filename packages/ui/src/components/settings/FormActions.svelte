<script lang="ts">
  import { swap } from './motion.svelte';
  import type { FormActionsProps } from './types';

  let { children, hint = undefined }: FormActionsProps = $props();
</script>

<div class="actions">
  {#if hint}
    <span class="hint" {@attach swap(() => hint)}
      >{#if typeof hint === 'string'}{hint}{:else}{@render hint()}{/if}</span
    >
  {/if}
  <div class="buttons">{@render children()}</div>
</div>

<style>
  .actions {
    display: flex;
    flex-wrap: wrap;
    align-items: center;
    justify-content: flex-end;
    gap: var(--gap-control);
    padding-top: var(--gap-field);
  }
  .buttons {
    display: flex;
    flex-wrap: wrap;
    align-items: center;
    justify-content: flex-end;
    gap: var(--gap-control);
    margin-left: auto;
  }
  .hint {
    overflow-wrap: anywhere;
    flex: 1 1 auto;
    min-width: 0;
    color: var(--text-muted);
    font-size: var(--text-footnote);
    line-height: var(--lh-footnote);
  }
</style>
