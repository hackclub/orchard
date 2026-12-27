<script lang="ts">
  import CopyButton from '../data/CopyButton.svelte';
  import type { DnsRecordProps } from './types';

  let { records, label = 'DNS records' }: DnsRecordProps = $props();

  const proxy = $derived(records.some((r) => typeof r.proxied === 'boolean'));
</script>

<div class="dns" class:dns--proxy={proxy} role="table" aria-label={label}>
  <div class="row head" role="row">
    <span role="columnheader">Type</span>
    <span role="columnheader">Name</span>
    <span role="columnheader">Value</span>
    {#if proxy}<span role="columnheader">Proxied</span>{/if}
  </div>
  {#each records as record (`${record.type}:${record.name}:${record.value}`)}
    <div class="row" role="row">
      <span class="cell type" role="cell">{record.type}</span>
      <span class="cell" role="cell">
        <span class="value" data-allow-clip title={record.name}>{record.name}</span>
        <CopyButton text={record.name} label="Copy name" />
      </span>
      <span class="cell" role="cell">
        <span class="value" data-allow-clip title={record.value}>{record.value}</span>
        <CopyButton text={record.value} label="Copy value" />
      </span>
      {#if proxy}
        <span class="cell type" role="cell"
          >{typeof record.proxied === 'boolean' ? String(record.proxied) : ''}</span
        >
      {/if}
    </div>
  {/each}
</div>

<style>
  .dns {
    --dns-r: calc(var(--radius-card) * var(--corner-scale));
    display: grid;
    grid-template-columns: max-content minmax(5rem, max-content) minmax(0, 1fr);
    min-width: 0;
    border-radius: var(--dns-r);
    corner-shape: var(--corner);
    background: var(--bg-sunken);
    box-shadow: inset 0 0 0 0.5px var(--border-default);
  }
  .dns--proxy {
    grid-template-columns: max-content minmax(5rem, max-content) minmax(0, 1fr) max-content;
  }
  .row {
    display: grid;
    grid-column: 1 / -1;
    grid-template-columns: subgrid;
    align-items: center;
    column-gap: 1.25rem;
    min-height: 2.75rem;
    padding: 0 0.375rem 0 1rem;
  }
  .dns--proxy .row {
    padding-right: 1rem;
  }
  .row + .row {
    box-shadow: inset 0 1px 0 var(--border-default);
  }
  .head {
    min-height: 2rem;
    color: var(--text-faint);
    font-size: var(--text-caption);
    font-weight: var(--weight-medium);
  }
  .cell {
    position: relative;
    display: flex;
    align-items: center;
    gap: 0.25rem;
    min-width: 0;
  }
  .cell:nth-child(3) {
    justify-content: space-between;
  }
  .type {
    color: var(--text-default);
    font-feature-settings: var(--font-features-ident);
    --rond: var(--rond-ident);
    font-size: var(--text-footnote);
    font-weight: var(--weight-medium);
  }
  .value {
    min-width: 0;
    overflow-x: clip;
    color: var(--text-default);
    font-feature-settings: var(--font-features-ident);
    --rond: var(--rond-ident);
    font-size: var(--text-footnote);
    text-overflow: ellipsis;
    white-space: nowrap;
  }
</style>
