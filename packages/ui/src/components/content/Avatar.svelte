<script lang="ts">
  import type { Snippet } from 'svelte';
  import { UserRound } from 'lucide-svelte';
  import type { AvatarProps } from '../../contracts';
  import RemoteImg from '../shell/RemoteImg.svelte';
  import { avatarInitials, logoSize } from './avatar';
  import { fade } from './flow';

  let {
    user = undefined,
    seed = undefined,
    size = undefined,
    alt = '',
    class: className = '',
    style = undefined,
    loading = undefined,
    shape = 'person',
    fallback = undefined
  }: Omit<AvatarProps, 'mood' | 'alive' | 'eyes'> & {
    shape?: 'person' | 'organization';
    fallback?: Snippet<[string]>;
  } = $props();

  const src = $derived(user?.imageUrl || null);
  let failed = $state<string | null>(null);

  const initials = $derived(avatarInitials(user, seed));
  const first = $derived([...initials][0] ?? '');
  const rest = $derived(initials.slice(first.length));
  const cls = $derived(
    [
      'ui-avatar',
      shape === 'organization' && `ui-avatar--logo ui-avatar--logo-${logoSize(size)}`,
      className
    ]
      .filter(Boolean)
      .join(' ')
  );
  const box = $derived(size ? `width:${size}px;height:${size}px;${style ?? ''}` : style);
</script>

{#if src && failed !== src}
  <RemoteImg
    {src}
    {alt}
    class="ui-avatar--photo {cls}"
    style={box}
    eager={loading !== 'lazy'}
    onerror={() => (failed = src)}
  />
{:else if fallback}
  {@render fallback(cls)}
{:else}
  <span
    in:fade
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
    border-radius: 50%;
    object-fit: cover;
    outline: 1px solid color-mix(in oklab, var(--neutral-10) 12%, transparent);
    outline-offset: -1px;
  }
  :global(:where(.ui-avatar--logo)) {
    --logo-r: var(--radius-control);
    border-radius: calc(var(--logo-r) * var(--corner-scale));
    corner-shape: var(--corner);
  }
  :global(:where(.ui-avatar--logo-mark)) {
    --logo-r: var(--radius-mark);
  }
  :global(:where(.ui-avatar--logo-sm)) {
    --logo-r: var(--radius-control-sm);
  }
  :global(:where(.ui-avatar--logo-lg)) {
    --logo-r: var(--radius-control-lg);
  }
  :global(:where(.ui-avatar--logo-xl)) {
    --logo-r: var(--radius-card);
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
    :global(:where(.ui-avatar--photo)) {
      width: 2rem;
      height: 2rem;
      aspect-ratio: 1;
    }
    :global(:where(.ui-avatar--initials)) {
      width: 2rem;
      height: 2rem;
    }
  }
</style>
