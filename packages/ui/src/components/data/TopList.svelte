<script lang="ts">
  import type { TopListProps } from './types';

  let {
    items,
    format,
    label,
    emphasis = $bindable(null),
    class: className = ''
  }: TopListProps = $props();

  const ranked = $derived(
    [...items].sort((a, b) => (b.value ?? -Infinity) - (a.value ?? -Infinity))
  );
  const peak = $derived(Math.max(0, ...ranked.map((item) => item.value ?? 0)) || 1);
</script>

<ol class="top {className}" aria-label={label}>
  {#each ranked as item (item.id)}
    <li
      class="item"
      class:item--on={emphasis === item.id}
      onpointerenter={() => (emphasis = item.id)}
      onpointerleave={() => (emphasis = null)}
    >
      <span class="value" class:value--none={item.value === null}
        >{item.value === null ? '–' : format(item.value)}</span
      >
      <span class="rule" aria-hidden="true"></span>
      <span class="track">
        {#if item.value !== null}
          <span
            class="fill"
            style:width="{Math.max(0, item.value / peak) * 100}%"
            style:--bar={item.color ?? 'var(--neutral-8)'}
          ></span>
        {/if}
        <span class="name" data-allow-clip title={item.label}>{item.label}</span>
      </span>
    </li>
  {/each}
</ol>

<style>
  .top {
    display: grid;
    grid-template-columns: max-content 1px minmax(0, 1fr);
    column-gap: 0.75rem;
    width: 100%;
    min-width: 0;
    margin: 0;
    padding: 0;
    font-size: var(--text-callout);
    font-variant-numeric: tabular-nums;
    line-height: var(--lh-callout);
    list-style: none;
    --rond: var(--rond-data);
  }
  .item {
    display: grid;
    grid-column: 1 / -1;
    grid-template-columns: subgrid;
    align-items: center;
  }
  .rule {
    align-self: stretch;
    background: var(--rule);
  }
  .value {
    min-width: 2ch;
    color: var(--text-default);
    text-align: right;
    white-space: nowrap;
  }
  .value--none {
    color: var(--text-muted);
  }
  .track {
    position: relative;
    display: flex;
    align-items: center;
    height: 1.75rem;
    min-width: 0;
    margin-block: 0.125rem;
  }
  .fill {
    position: absolute;
    inset: 0 auto 0 0;
    min-width: 2px;
    border-radius: calc(var(--radius-control-sm) * var(--corner-scale));
    corner-shape: var(--corner);
    background: color-mix(in oklab, var(--bar) 28%, transparent);
    transition: background-color var(--dur-fast) ease;
  }
  .item--on .fill {
    background: color-mix(in oklab, var(--bar) 45%, transparent);
  }
  .name {
    position: relative;
    min-width: 0;
    overflow-x: clip;
    padding-inline: 0.5rem;
    color: var(--text-default);
    text-overflow: ellipsis;
    white-space: nowrap;
  }
</style>
