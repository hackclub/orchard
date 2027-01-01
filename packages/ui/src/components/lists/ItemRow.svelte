<script lang="ts">
  import Icon from '../icons/Icon.svelte';
  import HoverActions from './HoverActions.svelte';
  import ItemTile from './ItemTile.svelte';
  import ListRow from './ListRow.svelte';
  import { needsAttention, splitActions } from './split';
  import type { ItemRowProps } from './types';
  import { tip } from '../overlays/tip.svelte';

  let {
    name,
    icon,
    status,
    href = undefined,
    onclick = undefined,
    image = undefined,
    address = undefined,
    detail = undefined,
    tags = [],
    meta = undefined,
    actions = undefined,
    menu = undefined,
    selected = false,
    flush = false,
    presence = false
  }: ItemRowProps = $props();

  const acts = $derived(splitActions(actions, menu).count > 0);
</script>

{#snippet leading()}<ItemTile {icon} {image} {status} />{/snippet}
{#snippet suffix()}
  {#if tags.length}
    <span class="tags" data-allow-clip>
      <span class="peg" aria-hidden="true"></span>
      {#each tags as tag (tag.label)}
        {@const Mark = tag.icon}
        <span class="tag" {@attach tip(() => tag.tooltip ?? tag.label)}>
          {#if Mark}<Icon icon={Mark} text="micro" />{/if}
          <span class="clip" data-allow-clip>{tag.label}</span>
        </span>
      {/each}
    </span>
  {/if}
  {#if needsAttention(status)}
    <span class="state status--{status.kind}" aria-hidden="true">{status.label}</span>
  {/if}
{/snippet}
{#snippet subtitle()}
  <span class="facts">
    {#if address}<span class="clip address" data-allow-clip {@attach tip(() => address)}
        >{address}</span
      >{/if}
    {#if detail}
      <span class="clip detail" data-allow-clip {@attach tip(() => detail)}
        >{#if address}<span aria-hidden="true">·&nbsp;</span>{/if}{detail}</span
      >
    {/if}
  </span>
{/snippet}
{#snippet fan()}
  <HoverActions {actions} {menu} layout="inline" label="Actions for {name}" />
{/snippet}

<ListRow
  title={name}
  {href}
  {onclick}
  {leading}
  titleSuffix={suffix}
  subtitle={address || detail ? subtitle : undefined}
  trailing={meta}
  actions={acts ? fan : undefined}
  {selected}
  {flush}
  {presence}
/>

<style>
  .clip {
    min-width: 0;
    overflow-x: clip;
    text-overflow: ellipsis;
  }
  .facts {
    display: flex;
    flex: 1;
    flex-wrap: wrap;
    gap: 0 var(--gap-hint);
    min-width: 0;
    height: 1lh;
    overflow: clip;
  }
  .address {
    max-width: 100%;
  }
  .detail {
    flex: 1 1 4rem;
  }
  .state {
    flex-shrink: 0;
    transition: color var(--fade-color) var(--curve-out);
    font-size: var(--text-caption);
    font-weight: var(--weight-medium);
  }
  .tags {
    display: flex;
    flex: 0 9999 auto;
    flex-wrap: wrap;
    align-items: center;
    gap: 0 var(--gap-related);
    min-width: 0;
    height: 1.25rem;
    overflow: clip;
  }
  .peg {
    width: 0;
    height: 1.25rem;
    margin-inline-end: calc(var(--gap-related) * -1);
  }
  .tag {
    display: inline-flex;
    align-items: center;
    gap: var(--gap-hint);
    flex: none;
    max-width: 10rem;
    height: 1.25rem;
    padding: 0 0.375rem;
    border-radius: var(--radius-mark);
    corner-shape: var(--corner-capsule);
    background: color-mix(in oklab, var(--neutral-10) 7%, transparent);
    color: var(--text-muted);
    font-size: var(--text-micro);
    line-height: var(--lh-micro);
    font-weight: var(--weight-medium);
    white-space: nowrap;
  }
  .tag > :global(svg) {
    flex-shrink: 0;
  }
  @container (max-width: 18rem) {
    .tags {
      display: none;
    }
  }
</style>
