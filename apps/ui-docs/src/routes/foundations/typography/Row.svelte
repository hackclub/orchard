<script lang="ts">
  import type { Snippet } from 'svelte';

  let { name, detail, children }: { name: string; detail?: string; children: Snippet } = $props();
</script>

<li>
  <span class="sample">{@render children()}</span>
  <span class="note"
    ><span class="name">{name}</span>{#if detail !== undefined}<span class="detail">{detail}</span
      >{/if}</span
  >
</li>

<style>
  li {
    display: grid;
    gap: var(--space-1);
    padding-block: var(--space-3);
    border-top: 1px solid var(--border-default);
  }
  li:first-child {
    padding-top: 0;
    border-top: none;
  }
  li:last-child {
    padding-bottom: 0;
  }
  .sample {
    min-width: 0;
    overflow-wrap: anywhere;
  }
  .note {
    display: flex;
    flex-wrap: wrap;
    justify-content: space-between;
    gap: 0 var(--space-3);
    color: var(--text-muted);
    font-size: var(--text-footnote);
    line-height: var(--lh-footnote);
  }
  .detail {
    flex: 1;
    text-align: end;
    font-variant-numeric: tabular-nums;
  }
</style>
