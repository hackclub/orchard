<script lang="ts">
  import type { DividerProps } from '../../contracts';
  import { tip } from '../overlays/tip.svelte';

  let { label = undefined }: DividerProps = $props();
</script>

{#if label}
  <div class="divider divider--label" role="separator" aria-label={label}>
    <span class="label" {@attach tip(() => label)} aria-hidden="true">{label}</span>
  </div>
{:else}
  <hr class="divider" />
{/if}

<style>
  .divider {
    width: 100%;
    min-width: 0;
    height: var(--hairline);
    margin: 0;
    border: 0;
    background: var(--rule-strong);
  }
  .divider--label {
    display: flex;
    align-items: center;
    gap: var(--gap-row);
    height: auto;
    background: none;
    font-size: var(--text-caption);
    line-height: var(--lh-caption);
    color: var(--text-muted);
    white-space: nowrap;
  }
  .label {
    min-width: 0;
    overflow-x: clip;
    text-overflow: ellipsis;
  }
  .divider--label::before,
  .divider--label::after {
    content: '';
    flex: 1 0 var(--space-6);
    height: var(--hairline);
    background: var(--rule-strong);
  }
</style>
