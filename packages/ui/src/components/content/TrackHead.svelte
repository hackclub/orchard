<script lang="ts">
  import { tip } from '../overlays/tip.svelte';
  import NumberRoll from './NumberRoll.svelte';
  import { swap } from './swap.svelte';

  let {
    label = undefined,
    detail = undefined,
    percent = undefined
  }: { label?: string; detail?: string; percent?: number } = $props();
</script>

{#if label || detail || percent !== undefined}
  <div class="head">
    {#if label}<span class="label" {@attach tip(() => label)}>{label}</span>{/if}
    {#if detail}
      <span class="value" {@attach tip(() => detail)} {@attach swap(() => detail)}>{detail}</span>
    {:else if percent !== undefined}
      <span class="value value--percent"><NumberRoll value="{percent}%" /></span>
    {/if}
  </div>
{/if}

<style>
  .head {
    display: flex;
    align-items: baseline;
    justify-content: space-between;
    gap: var(--gap-card);
    min-width: 0;
  }
  .label,
  .value {
    display: block;
    min-width: 0;
    overflow-x: clip;
    font-size: var(--text-callout);
    line-height: var(--lh-callout);
    text-overflow: ellipsis;
    white-space: nowrap;
  }
  .label {
    color: var(--text-default);
  }
  .value {
    flex-shrink: 1;
    margin-left: auto;
    color: var(--text-muted);
    font-variant-numeric: tabular-nums;
    text-align: right;
    --rond: var(--rond-data);
  }
  .value--percent {
    flex-shrink: 0;
  }
</style>
