<script lang="ts">
  import { untrack, type Snippet } from 'svelte';
  import { page } from '$app/state';
  import { Page, shared } from '@orchardlabs/ui';
  import Toc from './Toc.svelte';
  import { createToc } from './contents.svelte';
  import { shifting } from './shifting';

  let { title, actions, children }: { title: string; actions?: Snippet; children: Snippet } =
    $props();

  const toc = createToc();
  const key = untrack(() => `title:${page.url.pathname}`);
</script>

<div class="docs-page">
  <Page {title} width="narrow">
    {#snippet header()}
      <div class="head">
        <h1 class="text-display text-fg">
          <span class="name" {@attach shared(key)}>{title}</span>
        </h1>
        {#if actions}<div class="actions">{@render actions()}</div>{/if}
      </div>
    {/snippet}
    <div class="sections" {@attach shifting}>{@render children()}</div>
  </Page>
  <div class="aside"><Toc {toc} /></div>
</div>

<style>
  .docs-page {
    --docs-column: 48rem;
    display: grid;
    grid-template-columns: minmax(0, var(--docs-column));
    padding-inline: var(--page-gutter);
  }
  .docs-page > :global(.frame) {
    max-width: none;
    margin: 0;
    padding: var(--space-8) 0 var(--gap-page-end);
  }
  .docs-page > :global(.frame > .custom-head) {
    margin-bottom: var(--gap-page-title);
  }
  .head {
    display: flex;
    flex-wrap: wrap;
    align-items: center;
    justify-content: space-between;
    gap: var(--space-3) var(--gap-card);
    min-height: var(--lh-display);
  }
  .name {
    display: inline-block;
  }
  .actions {
    display: flex;
    flex-wrap: wrap;
    align-items: center;
    gap: var(--gap-related);
  }
  .sections {
    display: grid;
    grid-template-columns: minmax(0, 1fr);
    gap: var(--gap-section);
  }
  .sections > :global([data-shifting]) {
    will-change: transform;
  }
  .aside {
    display: none;
  }
  @media (width >= 90rem) {
    .docs-page {
      grid-template-columns: minmax(0, var(--docs-column)) 13rem;
      column-gap: var(--space-12);
    }
    .aside {
      display: block;
    }
  }
</style>
