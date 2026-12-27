<script lang="ts">
  import StatusDot from '../content/StatusDot.svelte';
  import { needsAttention } from './split';
  import type { ItemLineProps } from './types';

  let {
    name,
    icon: Icon,
    status,
    href = undefined,
    onclick = undefined,
    detail = undefined,
    value = undefined,
    chart = undefined,
    meta = undefined
  }: ItemLineProps = $props();

  const loud = $derived(needsAttention(status));
  const tag = $derived(href ? 'a' : onclick ? 'button' : 'div');
</script>

<svelte:element
  this={tag}
  class="line"
  class:line--interactive={tag !== 'div'}
  {href}
  type={tag === 'button' ? 'button' : undefined}
  {onclick}
  role={tag === 'div' ? 'group' : undefined}
>
  <StatusDot meta={status} size={8} label={loud ? undefined : status.label} />
  <span class="icon"><Icon size={14} aria-hidden="true" /></span>
  <span class="name" data-allow-clip title={name}>{name}</span>
  {#if loud}<span class="state status--{status.kind}">{status.label}</span>{/if}
  <span class="detail" data-allow-clip title={detail}>{detail ?? ''}</span>
  {#if chart || value}
    <span class="reading">
      {#if chart}<span class="chart">{@render chart()}</span>{/if}
      {#if value}<span>{value}</span>{/if}
    </span>
  {/if}
  {#if meta}
    <span class="meta">
      {#if typeof meta === 'string'}{meta}{:else}{@render meta()}{/if}
    </span>
  {/if}
</svelte:element>

<style>
  .line {
    position: relative;
    isolation: isolate;
    container-type: inline-size;
    display: flex;
    align-items: center;
    gap: 0.625rem;
    width: 100%;
    height: 2rem;
    padding: 0 0.5rem;
    border: none;
    background: none;
    color: var(--text-default);
    font: inherit;
    font-size: var(--text-callout);
    line-height: var(--lh-callout);
    text-align: start;
    text-decoration: none;
    white-space: nowrap;
  }
  .line--interactive {
    cursor: pointer;
  }
  .line::before {
    content: '';
    position: absolute;
    inset: 0.125rem 0;
    z-index: -1;
    border-radius: calc(var(--line-r, var(--radius-control-sm)) * var(--corner-scale));
    corner-shape: var(--corner);
    background: var(--bg-hover);
    opacity: 0;
    transition: opacity var(--dur-fast) ease;
  }
  .line--interactive:is(:hover, :focus-visible)::before {
    opacity: 1;
  }
  .line--interactive:active::before {
    background: var(--bg-active);
  }
  .line:focus-visible {
    outline: none;
  }
  .line:focus-visible::before {
    outline: var(--focus-ring-width) solid var(--focus-ring-color);
    outline-offset: calc(var(--focus-ring-width) * -1);
  }
  .icon {
    display: flex;
    flex-shrink: 0;
    color: var(--text-faint);
  }
  .name,
  .detail {
    min-width: 0;
    overflow-x: clip;
    text-overflow: ellipsis;
  }
  .state {
    flex-shrink: 0;
  }
  .detail {
    flex: 1 10 0;
    color: var(--text-muted);
  }
  .reading,
  .meta {
    display: inline-flex;
    flex-shrink: 0;
    align-items: center;
    justify-content: flex-end;
    gap: 0.5rem;
    color: var(--text-muted);
    font-size: var(--text-caption);
    font-variant-numeric: tabular-nums;
    --rond: var(--rond-data);
  }
  .chart {
    display: block;
    width: 3rem;
  }
  .meta {
    min-width: 3.25rem;
  }
  @container (max-width: 26rem) {
    .chart {
      display: none;
    }
  }
  @container (max-width: 22rem) {
    .reading {
      display: none;
    }
  }
</style>
