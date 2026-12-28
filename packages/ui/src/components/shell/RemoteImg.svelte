<script lang="ts" module>
  const settled = new Set<string>();

  export function isSettled(src: string | null | undefined): boolean {
    return !!src && settled.has(src);
  }
</script>

<script lang="ts">
  import { untrack } from 'svelte';
  import type { RemoteImgProps } from './types';

  let {
    src,
    alt = '',
    class: className = '',
    style,
    eager = false,
    onerror
  }: RemoteImgProps = $props();

  let ready = $state(untrack(() => settled.has(src)));
  let failed = $state(false);

  $effect(() => {
    const current = src;
    if (settled.has(current)) {
      ready = true;
      failed = false;
    } else {
      ready = false;
      failed = false;
    }
  });

  function markReady() {
    settled.add(src);
    ready = true;
  }

  function markFailed() {
    failed = true;
    onerror?.();
  }

  function catchEarly(img: HTMLImageElement) {
    if (!img.complete || img.currentSrc === '') return;
    if (img.naturalWidth > 0) markReady();
    else markFailed();
  }
</script>

{#if !failed}
  <img
    {src}
    {alt}
    class="ui-remote-img{className ? ` ${className}` : ''}"
    {style}
    class:is-ready={ready}
    loading={eager ? 'eager' : 'lazy'}
    fetchpriority={eager ? 'high' : 'auto'}
    decoding="async"
    onload={markReady}
    onerror={markFailed}
    {@attach (img) => untrack(() => catchEarly(img))}
  />
{/if}

<style>
  .ui-remote-img {
    opacity: 0;
    transition: opacity var(--fade-color) var(--curve-out);
  }
  .ui-remote-img.is-ready {
    opacity: 1;
  }
  :global(html.motion-off) .ui-remote-img,
  :global(html.motion-reduce) .ui-remote-img {
    transition: none;
  }
  @media (prefers-reduced-motion: reduce) {
    :global(:where(html:not(.motion-full):not(.motion-reduce))) .ui-remote-img {
      transition: none;
    }
  }
</style>
