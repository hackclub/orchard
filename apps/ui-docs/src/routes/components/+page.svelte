<script lang="ts">
  import { goto } from '$app/navigation';
  import { page } from '$app/state';
  import { SegmentedControl } from '@orchardlabs/ui';
  import Block from '$lib/Block.svelte';
  import Frame from '$lib/Frame.svelte';
  import Page from '$lib/Page.svelte';
  import { componentGroups } from '$lib/nav';
  import { codeOf, pageOf } from '$lib/pages';
  import { useSheet } from '$lib/sheet';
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
    {#if view === 'gallery'}
      <section aria-labelledby="{group.id}-heading">
        <h2 id="{group.id}-heading" class="heading text-title-3 text-fg">{group.title}</h2>
        <ul class="tiles">
          {#each group.items as item (item.href)}
            {@const Tile = tileOf(item.href)}
            <li class="tile">
              <div class="art" inert aria-hidden="true" data-allow-clip>
                {#if Tile}<Tile />{/if}
              </div>
              <a href={item.href} class="text-body font-medium text-fg">{item.title}</a>
            </li>
          {/each}
        </ul>
      </section>
    {:else}
      <Block title={group.title}>
        {#each group.items as item (item.href)}
          {@const Variations = pageOf(item.href)}
          <article class="part" id={item.href.split('/').at(-1)}>
            <h3 class="text-title-3"><a href={item.href}>{item.title}</a></h3>
            <Frame code={codeOf(item.href)} label={item.title}>
              {#if Variations}<Variations />{/if}
            </Frame>
          </article>
        {/each}
      </Block>
    {/if}
  {/each}
</Page>

<style>
  .heading {
    padding: 2.5rem var(--page-x) 1rem;
    border-top: 1px solid var(--border-default);
  }
  section + section .heading {
    border-top: 0;
  }
  .tiles {
    display: grid;
    grid-template-columns: minmax(0, 1fr);
    overflow: clip;
    border-block: 1px solid var(--border-default);
  }
  .tile {
    position: relative;
    display: grid;
    grid-template-rows: minmax(11rem, auto) auto;
    grid-template-columns: minmax(0, 1fr);
    min-width: 0;
    margin: 0 -1px -1px 0;
    border-right: 1px solid var(--border-default);
    border-bottom: 1px solid var(--border-default);
  }
  .tile:hover {
    background: var(--bg-surface);
  }
  .art {
    display: grid;
    grid-template-columns: minmax(0, 1fr);
    place-items: center;
    place-content: center;
    min-width: 0;
    padding: 2rem var(--page-x) 1.5rem;
    overflow: clip;
  }
  .tile a {
    padding: 0 var(--page-x) 1.25rem;
    text-decoration: none;
  }
  .tile a::after {
    position: absolute;
    inset: 0;
    content: '';
  }
  .tile a:focus-visible {
    outline: none;
  }
  .tile a:focus-visible::after {
    outline: var(--focus-ring-width) solid var(--focus-ring-color);
    outline-offset: -3px;
  }
  @media (width >= 48rem) {
    .tiles {
      grid-template-columns: repeat(2, minmax(0, 1fr));
    }
    .tile {
      grid-template-rows: 15.5rem auto;
    }
  }
  @media (width >= 64rem) {
    .tiles {
      grid-template-columns: repeat(3, minmax(0, 1fr));
    }
  }
  .part {
    display: grid;
    grid-template-columns: minmax(0, 1fr);
    gap: 0.75rem;
    scroll-margin-top: 5rem;
  }
  .part + .part {
    margin-top: 2.5rem;
  }
  .part a {
    color: var(--text-default);
    text-decoration: underline transparent;
    text-underline-offset: 4px;
  }
  .part a:hover {
    text-decoration-color: currentColor;
  }
</style>
