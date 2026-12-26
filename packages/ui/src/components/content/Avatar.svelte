<script lang="ts" module>
  const loaded = new Set<string>();
</script>

<script lang="ts">
  import type { Snippet } from 'svelte';
  import { UserRound } from 'lucide-svelte';
  import type { AvatarProps } from '../../contracts';
  import { ui } from '../../config.svelte';
  import { avatarInitials } from './avatar';

  let {
    user = undefined,
    seed = undefined,
    size = undefined,
    alt = '',
    class: className = '',
    style = undefined,
    loading = undefined,
    fallback = undefined
  }: Omit<AvatarProps, 'mood' | 'alive' | 'eyes'> & { fallback?: Snippet } = $props();

  const src = $derived(user?.imageUrl || null);
  let failed = $state<string | null>(null);
  let ready = $state<string | null>(null);

  const initials = $derived(avatarInitials(user, seed));
  const first = $derived([...initials][0] ?? '');
  const rest = $derived(initials.slice(first.length));
  const cls = $derived(className ? `ui-avatar ${className}` : 'ui-avatar');
  const box = $derived(size ? `width:${size}px;height:${size}px;${style ?? ''}` : style);

  function markReady(url: string) {
    loaded.add(url);
    ready = url;
  }

  function settle(url: string) {
    return (img: HTMLImageElement) => {
      if (!img.complete || img.currentSrc === '') return;
      if (img.naturalWidth > 0) markReady(url);
      else failed = url;
    };
  }
</script>

{#if src && failed !== src}
  <img
    {src}
    {alt}
    class="ui-remote-img photo {cls}"
    class:photo--ready={ready === src || loaded.has(src)}
    style={box}
    width={ui.refined ? (size ?? 32) : undefined}
    height={ui.refined ? (size ?? 32) : undefined}
    loading={loading ?? 'eager'}
    fetchpriority={loading === 'lazy' ? 'auto' : 'high'}
    decoding="async"
    onload={() => markReady(src)}
    onerror={() => (failed = src)}
    {@attach settle(src)}
  />
{:else if src && !ui.refined}{''}
{:else if fallback}
  {@render fallback()}
{:else}
  <span
    class="{cls} ui-avatar--initials"
    style={box}
    role={alt ? 'img' : undefined}
    aria-label={alt || undefined}
    aria-hidden={alt ? undefined : 'true'}
  >
    <span class="letters" aria-hidden="true">
      {#if initials}{first}<span class="rest">{rest}</span>{:else}<UserRound size="1.25em" />{/if}
    </span>
  </span>
{/if}

<style>
  .photo {
    opacity: 0;
    transition: opacity var(--dur-fast) ease-out;
  }
  .photo--ready {
    opacity: 1;
  }
  :global(html.motion-off) .photo,
  :global(html.motion-reduce) .photo {
    transition: none;
  }
  @media (prefers-reduced-motion: reduce) {
    :global(:where(html:not(.motion-full):not(.motion-reduce))) .photo {
      transition: none;
    }
  }
  .letters {
    display: flex;
    align-items: center;
    justify-content: center;
    width: 100%;
    height: 100%;
    font-size: max(40cqi, 0.5625rem);
    font-weight: var(--weight-semibold);
    line-height: 1;
    user-select: none;
  }
  @container (max-width: 1.5rem) {
    .letters {
      font-size: 50cqi;
    }
    .rest {
      display: none;
    }
  }
  :global(:where(.ui-avatar)) {
    flex-shrink: 0;
    border-radius: calc(26% * var(--corner-scale));
    corner-shape: var(--corner);
    object-fit: cover;
    outline: 0.5px solid color-mix(in oklab, var(--neutral-10) 12%, transparent);
    outline-offset: -0.5px;
  }
  :global(:where(.ui-avatar--initials)) {
    display: inline-block;
    overflow: hidden;
    container-type: inline-size;
    background: var(--accent-3);
    color: var(--accent-9);
    vertical-align: middle;
  }
  @layer base {
    :global(:where(html.ui-refined)) :where(.photo) {
      aspect-ratio: 1;
    }
    :global(:where(.ui-avatar--initials)) {
      width: 2rem;
      height: 2rem;
    }
  }
</style>
