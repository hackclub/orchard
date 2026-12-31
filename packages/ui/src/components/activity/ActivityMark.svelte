<script lang="ts">
  import Icon from '../icons/Icon.svelte';
  import type { IconComponent } from '../../contracts';

  let {
    title,
    image = undefined,
    icon: Mark = undefined,
    size = 'sm'
  }: { title: string; image?: string | null; icon?: IconComponent; size?: 'sm' | 'md' } = $props();

  let failed = $state<string | null>(null);
</script>

<span class="mark mark--{size}" aria-hidden="true" data-tile>
  {#if image && failed !== image}
    <img src={image} alt="" decoding="async" onerror={() => (failed = image)} />
  {:else if Mark}
    <Icon icon={Mark} text={size === 'md' ? 'body' : 'micro'} />
  {:else}
    {[...title][0]?.toUpperCase()}
  {/if}
</span>

<style>
  .mark {
    display: grid;
    flex-shrink: 0;
    place-items: center;
    overflow: hidden;
    width: var(--tile-sm);
    height: var(--tile-sm);
    border-radius: calc(var(--radius-tile-sm) * var(--corner-scale));
    mask: var(--squircle);
    corner-shape: var(--corner);
    background: var(--neutral-9);
    color: var(--neutral-app);
    font-size: var(--text-caption);
    font-weight: var(--weight-medium);
    line-height: 1;
  }
  .mark--md {
    width: var(--tile-md);
    height: var(--tile-md);
    border-radius: calc(var(--radius-tile-md) * var(--corner-scale));
    mask: var(--squircle);
    font-size: var(--text-headline);
  }
  img {
    width: 100%;
    height: 100%;
    object-fit: cover;
  }
</style>
