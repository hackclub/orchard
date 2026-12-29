<script lang="ts">
  import { goto } from '$app/navigation';
  import { page } from '$app/state';
  import { SegmentedControl } from '@orchardlabs/ui';
  import Block from '$lib/Block.svelte';
  import CopyButton from '$lib/CopyButton.svelte';
  import Page from '$lib/Page.svelte';
  import { componentGroups } from '$lib/nav';
  import { codeOf, pageOf } from '$lib/pages';
  import { useSheet } from '$lib/sheet';
  import Tiles from '$lib/Tiles.svelte';
  import { tileOf } from '$lib/tiles';

  useSheet();

  const view = $derived(page.url.searchParams.get('view') === 'all' ? 'all' : 'gallery');

  function show(next: string) {
    void goto(next === 'all' ? '/components?view=all' : '/components', {
      keepFocus: true,
      noScroll: true
    });
  }
</script>

<svelte:head><title>Components - Orchard Design System</title></svelte:head>

<Page title="Components">
  {#snippet actions()}
    <SegmentedControl
      label="View"
      value={view}
      onchange={show}
      options={[
        { value: 'gallery', label: 'Gallery' },
        { value: 'all', label: 'All variations' }
      ]}
    />
  {/snippet}

  {#each componentGroups as group (group.id)}
    <Block title={group.title} id={group.id}>
      {#if view === 'gallery'}
        <div class="view">
          <Tiles
            label={group.title}
            tiles={group.items.map((item) => ({ ...item, art: tileOf(item.href) }))}
          />
        </div>
      {:else}
        <div class="view parts">
          {#each group.items as item (item.href)}
            {@const Variations = pageOf(item.href)}
            {@const code = codeOf(item.href)}
            <article class="part" id={item.href.split('/').at(-1)}>
              <div class="part-head">
                <h3 class="text-title-3"><a href={item.href}>{item.title}</a></h3>
                {#if code}<CopyButton text={code} label="Copy code, {item.title}" size="md" />{/if}
              </div>
              {#if Variations}<Variations />{/if}
            </article>
          {/each}
        </div>
      {/if}
    </Block>
  {/each}
</Page>

<style>
  .view {
    transition: opacity var(--fade-in) var(--curve-out);
  }
  @starting-style {
    .view {
      opacity: 0;
    }
  }
  .parts {
    display: grid;
    grid-template-columns: minmax(0, 1fr);
    gap: var(--space-8);
  }
  .part {
    display: grid;
    grid-template-columns: minmax(0, 1fr);
    gap: var(--gap-row);
  }
  .part-head {
    display: flex;
    align-items: center;
    justify-content: space-between;
    gap: var(--gap-card);
    min-height: var(--space-8);
  }
  .part a {
    color: var(--text-default);
    text-decoration: underline transparent;
    text-underline-offset: 4px;
  }
  @media (hover: hover) and (pointer: fine) {
    .part a:hover {
      text-decoration-color: currentColor;
    }
  }
</style>
