<script lang="ts">
  import type { Snippet } from 'svelte';
  import { page } from '$app/state';
  import { Button, CodeBlock, IconButton, Kbd } from '@orchardlabs/ui';
  import { ArrowLeft, ArrowRight, Check, X } from 'lucide-svelte';
  import Block from './Block.svelte';
  import Example from './Example.svelte';
  import type { Example as ExampleData } from './examples';
  import './previewStyles';
  import Page from './Page.svelte';
  import { placeOf } from './nav';
  import { inSheet } from './sheet';

  type Prop = { name: string; type: string; default?: string; description: string };
  type Key = { keys: string[]; action: string };

  let {
    title,
    props,
    keys,
    setup,
    guide,
    good,
    bad,
    truncates = false,
    children
  }: {
    title: string;
    props: Prop[];
    keys?: Key[];
    setup?: { title: string; code: string };
    guide: [string, string];
    good: Snippet;
    bad: Snippet;
    truncates?: boolean;
    children: Snippet;
  } = $props();

  const sheet = inSheet();
  const examples = $derived((page.data.examples ?? []) as ExampleData[]);
  const place = $derived(placeOf(page.url.pathname));
  const defaults = $derived(props.some((prop) => prop.default));
  const variants = $derived(examples.some((example) => example.title === 'Variants'));
</script>

<svelte:head>
  {#if !sheet}<title>{title} - Orchard Design System</title>{/if}
</svelte:head>

{#snippet verdict(kind: 'Do' | "Don't", text: string, demo: Snippet)}
  <div class="verdict">
    <p class="why">
      <strong class="mark" data-kind={kind === 'Do' ? 'do' : 'dont'}>
        {#if kind === 'Do'}
          <Check size={16} strokeWidth={2.5} aria-hidden="true" />
        {:else}
          <X size={16} strokeWidth={2.5} aria-hidden="true" />
        {/if}
        {kind}
      </strong>
      <span>{text}</span>
    </p>
    <div class="demo" data-surface="card" inert>{@render demo()}</div>
  </div>
{/snippet}

<div class="contents" data-truncates={truncates || undefined}>
  {#if sheet}
    {@render children()}
  {:else}
    <Page {title}>
      {#snippet actions()}
        {#if place.previous}
          <IconButton
            icon={ArrowLeft}
            variant="secondary"
            label="Previous, {place.previous.title}"
            href={place.previous.href}
          />
        {/if}
        {#if place.next}
          <IconButton
            icon={ArrowRight}
            variant="secondary"
            label="Next, {place.next.title}"
            href={place.next.href}
          />
        {/if}
      {/snippet}
      {#each examples as example (example.title)}
        <Example {...example} />
      {/each}

      <Block title={variants ? 'States' : 'Variants'}>{@render children()}</Block>

      {#if props.length}
        <Block title="Props">
          <div class="card" data-surface="card" role="region" aria-label="Props table">
            <table class="props" class:props--defaults={defaults}>
              <thead>
                <tr>
                  <th class="name">Name</th>
                  <th class="type">Type</th>
                  {#if defaults}<th class="default">Default</th>{/if}
                  <th>Description</th>
                </tr>
              </thead>
              <tbody>
                {#each props as prop (prop.name)}
                  <tr>
                    <td class="name">{prop.name}</td>
                    <td class="type">{prop.type}</td>
                    {#if defaults}
                      <td class="default" class:none={!prop.default}>{prop.default ?? ''}</td>
                    {/if}
                    <td class="about">{prop.description}</td>
                  </tr>
                {/each}
              </tbody>
            </table>
          </div>
        </Block>
      {:else}
        <Block title="Props"><p class="text-muted">None</p></Block>
      {/if}

      {#if keys?.length}
        <Block title="Keyboard">
          <div class="card" data-surface="card">
            <table class="keys">
              <thead class="sr-only">
                <tr><th>Key</th><th>Action</th></tr>
              </thead>
              <tbody>
                {#each keys as key (key.action)}
                  <tr>
                    <td>
                      <span class="caps">
                        {#each key.keys as cap (cap)}<Kbd keys={cap} />{/each}
                      </span>
                    </td>
                    <td>{key.action}</td>
                  </tr>
                {/each}
              </tbody>
            </table>
          </div>
        </Block>
      {/if}

      {#if setup}
        <Block title={setup.title}>
          <CodeBlock code={setup.code} syntax="svelte" label={setup.title} />
        </Block>
      {/if}

      <Block title="Do and don't">
        <div class="pair">
          {@render verdict('Do', guide[0], good)}
          {@render verdict("Don't", guide[1], bad)}
        </div>
      </Block>
    </Page>
  {/if}
</div>

<style>
  .card {
    padding-block: var(--space-1);
    container-type: inline-size;
    overflow: clip;
    border-radius: calc(var(--radius-card) * var(--corner-scale));
    corner-shape: var(--corner);
    background: var(--bg-surface);
    box-shadow: var(--elev-1);
  }
  .card:has(.keys):not(:has(tbody tr:nth-child(2))) {
    border-radius: calc(var(--radius-strip) * var(--corner-scale));
    corner-shape: var(--corner);
  }
  table {
    width: 100%;
    border-collapse: collapse;
    font-size: var(--text-body);
    line-height: var(--lh-body);
    text-align: left;
  }
  tr + tr,
  .props tbody tr {
    border-top: 1px solid var(--border-default);
  }
  .props {
    table-layout: fixed;
  }
  th,
  td {
    padding: var(--space-3) var(--space-2);
    vertical-align: baseline;
    overflow-wrap: anywhere;
  }
  th {
    padding-block: var(--space-2);
    color: var(--text-muted);
    font-size: var(--text-callout);
    font-weight: var(--weight-medium);
  }
  tr > :first-child {
    padding-left: var(--inset-card);
  }
  tr > :last-child {
    padding-right: var(--inset-card);
  }
  th.name {
    width: 22%;
  }
  th.type {
    width: 28%;
  }
  th.default {
    width: 14%;
  }
  td:is(.name, .type, .default) {
    font-family: var(--font-mono);
    font-size: var(--text-callout);
  }
  td.name {
    font-weight: var(--weight-medium);
  }
  td:is(.type, .default) {
    color: var(--text-muted);
  }
  .keys td:first-child {
    width: 13rem;
  }
  .caps {
    display: flex;
    flex-wrap: wrap;
    gap: var(--space-1);
  }
  @container (width < 40rem) {
    .props thead {
      position: absolute;
      width: 1px;
      height: 1px;
      overflow: hidden;
      clip-path: inset(50%);
    }
    .props,
    .props tbody {
      display: block;
    }
    .props tbody tr {
      display: flex;
      flex-direction: column;
      gap: var(--space-1);
      padding: var(--space-3) var(--inset-card);
    }
    .props tbody tr:first-child {
      border-top: 0;
    }
    .props td {
      padding: 0;
    }
    .props td.none {
      display: none;
    }
    .props td.default::before {
      content: 'default ';
    }
    .props td.about {
      order: -1;
    }
    .props td.name {
      order: -2;
    }
    .keys td:first-child {
      width: 9rem;
    }
  }
  .pair {
    display: grid;
    grid-template-columns: minmax(0, 1fr);
    gap: var(--gap-group) var(--gap-card);
  }
  .verdict {
    display: grid;
    grid-template-rows: auto 1fr;
    grid-template-columns: minmax(0, 1fr);
    gap: var(--gap-row);
    min-width: 0;
  }
  .demo {
    --bar-inset: 0px;
    --bar-top: 0px;
    display: grid;
    grid-template-columns: minmax(0, 1fr);
    place-content: center;
    place-items: center;
    box-sizing: border-box;
    min-height: 11rem;
    padding: var(--space-6);
    border-radius: calc(var(--radius-card) * var(--corner-scale));
    corner-shape: var(--corner);
    background: var(--bg-surface);
    box-shadow: var(--elev-1);
  }
  .why {
    display: flex;
    align-items: flex-start;
    gap: var(--gap-related);
    margin: 0;
    color: var(--text-default);
    font-size: var(--text-body);
    line-height: var(--lh-body);
  }
  .why > span {
    padding-block: calc((var(--space-6) - var(--lh-body)) / 2);
  }
  .mark {
    display: inline-flex;
    flex-shrink: 0;
    align-items: center;
    gap: var(--gap-hint);
    box-sizing: border-box;
    height: var(--space-6);
    padding-inline: var(--space-1) var(--space-2);
    border-radius: var(--radius-mark);
    corner-shape: var(--corner-capsule);
    font-size: var(--text-callout);
    font-weight: var(--weight-semibold);
  }
  .mark[data-kind='do'] {
    background: var(--status-success-bg);
    color: var(--status-success);
  }
  .mark[data-kind='dont'] {
    background: var(--status-error-bg);
    color: var(--status-error);
  }
  @media (width >= 48rem) {
    .pair {
      grid-template-columns: repeat(2, minmax(0, 1fr));
    }
  }
</style>
