<script lang="ts">
  import CopyButton from '../data/CopyButton.svelte';
  import { reflow, resize } from '../../motion/index';
  import { arriveCells, departCells } from './motion.svelte';
  import type { DnsRecordProps } from './types';
  import { tip } from '../overlays/tip.svelte';

  let { records, label = 'DNS records' }: DnsRecordProps = $props();

  const proxy = $derived(records.some((r) => typeof r.proxied === 'boolean'));
</script>

<div
  class="dns"
  data-surface="card"
  class:dns--proxy={proxy}
  role="table"
  aria-label={label}
  {@attach reflow()}
  {@attach resize()}
>
  <div class="row head" role="row">
    <span role="columnheader">Type</span>
    <span role="columnheader">Name</span>
    <span role="columnheader">Value</span>
    {#if proxy}<span role="columnheader">Proxied</span>{/if}
  </div>
  {#each records as record (`${record.type}:${record.name}:${record.value}`)}
    <div class="row" role="row" in:arriveCells out:departCells>
      <span class="cell type" role="cell">{record.type}</span>
      <span class="cell" role="cell">
        <span class="value" data-allow-clip {@attach tip(() => record.name)}>{record.name}</span>
        <CopyButton text={record.name} label="Copy name" />
      </span>
      <span class="cell" role="cell">
        <span class="value" data-allow-clip {@attach tip(() => record.value)}>{record.value}</span>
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
    grid-template-columns: max-content fit-content(40%) minmax(0, 1fr);
    min-width: 0;
    border-radius: var(--dns-r);
    corner-shape: var(--corner);
    background: var(--depth-sheen), var(--bg-surface);
    box-shadow: var(--shadow-raised);
  }
  .dns--proxy {
    grid-template-columns: max-content fit-content(40%) minmax(0, 1fr) max-content;
  }
  .row {
    display: grid;
    grid-column: 1 / -1;
    grid-template-columns: subgrid;
    align-items: center;
    column-gap: var(--gap-field);
    min-height: var(--row-list);
    padding: 0 var(--space-2) 0 var(--card-pad);
  }
  .dns--proxy .row {
    padding-right: var(--card-pad);
  }
  .row + .row {
    background: linear-gradient(var(--border-default), var(--border-default)) no-repeat
      var(--card-pad) 0 / 100% 1px;
  }
  .head {
    min-height: var(--row-menu);
    color: var(--text-muted);
    font-size: var(--text-footnote);
    line-height: var(--lh-footnote);
    font-weight: var(--weight-medium);
  }
  .cell {
    position: relative;
    display: flex;
    align-items: center;
    gap: var(--gap-hint);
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
