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
    grid-template-columns: minmax(3rem, max-content) minmax(0, 2fr) minmax(0, 3fr);
    min-width: 0;
    padding-block: var(--space-2);
    border-radius: calc(var(--radius-card) * var(--corner-scale));
    corner-shape: var(--corner);
    background: var(--bg-surface);
    box-shadow: var(--shadow-raised);
  }
  .dns--1 {
    grid-template-columns: minmax(3rem, max-content) minmax(0, 2fr) minmax(0, 3fr) max-content;
  }
  .dns--2 {
    grid-template-columns:
      minmax(3rem, max-content) minmax(0, 2fr) minmax(0, 3fr)
      max-content max-content;
  }
  .row {
    display: grid;
    grid-column: 1 / -1;
    grid-template-columns: subgrid;
    align-items: center;
    column-gap: var(--space-5);
    min-height: var(--row-list-lg);
    padding-inline: var(--inset-card);
  }
  .record {
    background: linear-gradient(var(--border-default), var(--border-default)) no-repeat
      var(--inset-card) 0 / calc(100% - 2 * var(--inset-card)) 1px;
  }
  .head {
    min-height: var(--row-table);
    color: var(--text-muted);
    font-size: var(--text-footnote);
    line-height: var(--lh-footnote);
    font-weight: var(--weight-medium);
  }
  .cell {
    position: relative;
    display: flex;
    align-items: center;
    justify-content: space-between;
    gap: var(--gap-control);
    min-width: 0;
  }
  .cell > :global(.anchor) {
    flex-shrink: 0;
  }
  .cell :global(button) {
    margin-inline-end: calc((1rem - var(--control-sm)) / 2);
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
    font-size: var(--text-ident);
    line-height: var(--lh-ident);
    font-variant-numeric: tabular-nums;
    text-overflow: ellipsis;
    white-space: nowrap;
  }
  .type {
    font-weight: var(--weight-semibold);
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
      padding-block: var(--inset-panel);
    }
    .dns .head + .record {
      background: none;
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
      padding-block: var(--inset-panel);
    }
    .dns:not(.dns--0) .head + .record {
      background: none;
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
    }
  }
</style>
