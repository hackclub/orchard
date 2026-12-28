<script lang="ts">
  import type { IconComponent } from '../../contracts';

  let {
    title,
    image = undefined,
    icon: Icon = undefined,
    size = 'sm'
  }: { title: string; image?: string | null; icon?: IconComponent; size?: 'sm' | 'md' } = $props();

  let failed = $state<string | null>(null);
</script>

<span class="mark mark--{size}" aria-hidden="true">
  {#if image && failed !== image}
    <img src={image} alt="" decoding="async" onerror={() => (failed = image)} />
  {:else if Icon}
    <Icon size={size === 'md' ? 17 : 13} strokeWidth={2} />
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
    width: 1.5rem;
    height: 1.5rem;
    border-radius: calc(var(--radius-mark) * var(--corner-scale));
    corner-shape: var(--corner);
    background: var(--neutral-9);
    color: var(--neutral-app);
    font-size: var(--text-caption);
    font-weight: var(--weight-medium);
    line-height: 1;
  }
  .mark--md {
    width: 2.25rem;
    height: 2.25rem;
    border-radius: calc(var(--radius-control) * var(--corner-scale));
    font-size: var(--text-headline);
  }
  img {
    width: 100%;
    height: 100%;
    object-fit: cover;
  }
</style>
