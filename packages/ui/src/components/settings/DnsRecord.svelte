<script lang="ts">
  import CopyButton from '../data/CopyButton.svelte';
  import { reflow, resize } from '../../motion/index';
  import { arriveCells, departCells } from './motion.svelte';
  import type { DnsRecordProps } from './types';
  import { tip } from '../overlays/tip.svelte';

  let { records, label = 'DNS records' }: DnsRecordProps = $props();

  const ttl = $derived(records.some((r) => r.ttl !== undefined));
  const proxy = $derived(records.some((r) => typeof r.proxied === 'boolean'));
  const extras = $derived(Number(ttl) + Number(proxy));
</script>

{#snippet key(text: string)}<span class="key" aria-hidden="true">{text}</span>{/snippet}

{#snippet copied(text: string, name: string)}
  <span class="value" data-allow-clip {@attach tip(() => text)}>{text}</span>
  <CopyButton {text} label={name} />
{/snippet}

<div class="fit">
  <div
    class="dns dns--{extras}"
    data-surface="card"
    role="table"
    aria-label={label}
    {@attach reflow()}
    {@attach resize()}
  >
    <div class="row head" role="row">
      <span role="columnheader">Type</span>
      <span role="columnheader">Name</span>
      <span role="columnheader">Value</span>
      {#if ttl}<span role="columnheader">TTL</span>{/if}
      {#if proxy}<span role="columnheader">Proxied</span>{/if}
    </div>
    {#each records as record (`${record.type}:${record.name}:${record.value}`)}
      <div class="row record" role="row" in:arriveCells out:departCells>
        <span class="cell" role="cell">
          {@render key('Type')}<span class="value type">{record.type}</span>
        </span>
        <span class="cell" role="cell">
          {@render key('Name')}{@render copied(record.name, 'Copy name')}
        </span>
        <span class="cell" role="cell">
          {@render key('Value')}{@render copied(record.value, 'Copy value')}
        </span>
        {#if ttl}
          <span class="cell" role="cell">
            {@render key('TTL')}<span class="value">{record.ttl ?? ''}</span>
          </span>
        {/if}
        {#if proxy}
          <span class="cell" role="cell">
            {@render key('Proxied')}<span class="value"
              >{typeof record.proxied === 'boolean' ? (record.proxied ? 'Yes' : 'No') : ''}</span
            >
          </span>
        {/if}
      </div>
    {/each}
  </div>
</div>

<style>
  .fit {
    container-type: inline-size;
    width: 100%;
    min-width: 0;
  }
  .dns {
    display: grid;
    grid-template-columns: max-content minmax(5rem, max-content) minmax(0, 1fr);
    min-width: 0;
    border-radius: calc(var(--radius-card) * var(--corner-scale));
    corner-shape: var(--corner);
    background: var(--bg-sunken);
  }
  .dns--1 {
    grid-template-columns: max-content minmax(5rem, max-content) minmax(0, 1fr) max-content;
  }
  .dns--2 {
    grid-template-columns:
      max-content minmax(5rem, max-content) minmax(0, 1fr)
      max-content max-content;
  }
  .row {
    display: grid;
    grid-column: 1 / -1;
    grid-template-columns: subgrid;
    align-items: center;
    column-gap: var(--space-5);
    min-height: var(--row-table);
    padding: 0 calc(var(--space-3) / 2) 0 var(--space-4);
  }
  .dns:not(.dns--0) .row {
    padding-right: var(--space-4);
  }
  .row + .row {
    box-shadow: inset 0 1px 0 var(--border-default);
  }
  .head {
    min-height: var(--control-md);
    color: var(--text-faint);
    font-size: var(--text-caption);
    font-weight: var(--weight-medium);
  }
  .cell {
    position: relative;
    display: flex;
    align-items: center;
    gap: var(--space-1);
    min-width: 0;
  }
  .cell:nth-child(3) {
    justify-content: space-between;
  }
  .cell > :global(.anchor) {
    flex-shrink: 0;
  }
  .key {
    display: none;
    flex: 0 0 4rem;
    color: var(--text-muted);
    font-size: var(--text-callout);
    line-height: var(--lh-callout);
  }
  .value {
    min-width: 0;
    overflow-x: clip;
    color: var(--text-default);
    font-feature-settings: var(--font-features-ident);
    --rond: var(--rond-ident);
    font-size: var(--text-footnote);
    font-variant-numeric: tabular-nums;
    text-overflow: ellipsis;
    white-space: nowrap;
  }
  .type {
    font-weight: var(--weight-medium);
  }
  @container (width < 26rem) {
    .dns {
      display: block;
      padding-block: 0;
    }
    .dns .head {
      position: absolute;
      width: 1px;
      height: 1px;
      min-height: 0;
      padding: 0;
      overflow: hidden;
      clip-path: inset(50%);
    }
    .dns .record {
      display: flex;
      flex-direction: column;
      align-items: stretch;
      gap: var(--space-1);
      min-height: 0;
      padding: var(--inset-panel) var(--inset-card);
    }
    .dns .head + .record {
      box-shadow: none;
    }
    .dns .cell {
      align-items: flex-start;
      justify-content: flex-start;
      min-height: var(--control-sm);
      padding-block: var(--space-1);
    }
    .dns .key {
      display: block;
    }
    .dns .value {
      flex: 1;
      overflow-wrap: anywhere;
      white-space: normal;
    }
    .dns .cell :global(button) {
      margin-block: calc(var(--space-1) * -1);
      margin-inline-end: calc((1rem - var(--control-sm)) / 2);
    }
  }
  @container (width < 34rem) {
    .dns:not(.dns--0) {
      display: block;
      padding-block: 0;
    }
    .dns:not(.dns--0) .head {
      position: absolute;
      width: 1px;
      height: 1px;
      min-height: 0;
      padding: 0;
      overflow: hidden;
      clip-path: inset(50%);
    }
    .dns:not(.dns--0) .record {
      display: flex;
      flex-direction: column;
      align-items: stretch;
      gap: var(--space-1);
      min-height: 0;
      padding: var(--inset-panel) var(--inset-card);
    }
    .dns:not(.dns--0) .head + .record {
      box-shadow: none;
    }
    .dns:not(.dns--0) .cell {
      align-items: flex-start;
      justify-content: flex-start;
      min-height: var(--control-sm);
      padding-block: var(--space-1);
    }
    .dns:not(.dns--0) .key {
      display: block;
    }
    .dns:not(.dns--0) .value {
      flex: 1;
      overflow-wrap: anywhere;
      white-space: normal;
    }
    .dns:not(.dns--0) .cell :global(button) {
      margin-block: calc(var(--space-1) * -1);
      margin-inline-end: calc((1rem - var(--control-sm)) / 2);
    }
  }
</style>
