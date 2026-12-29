<script lang="ts">
  import { untrack } from 'svelte';
  import { replaceState } from '$app/navigation';
  import { page } from '$app/state';
  import { indicator } from '@orchardlabs/ui/components/navigation/indicator.svelte.ts';
  import { motionLevel } from '@orchardlabs/ui/motion';
  import type { Toc } from './contents.svelte';

  let { toc }: { toc: Toc } = $props();

  const LINE = 160;

  let current = $state('');
  let link = $state<HTMLElement>();
  let pinned = '';

  function restOf(el: HTMLElement) {
    const { scrollHeight } = document.documentElement;
    const inset = parseFloat(getComputedStyle(document.documentElement).scrollPaddingTop) || 0;
    const top = el.getBoundingClientRect().top + scrollY - inset;
    return Math.max(0, Math.min(top, scrollHeight - innerHeight));
  }

  function resting(id: string) {
    const el = document.getElementById(id);
    return !!el && Math.abs(restOf(el) - scrollY) < 2;
  }

  $effect(() => {
    const count = toc.entries.length;
    if (count) untrack(() => toc.sort());
  });

  $effect(() => {
    const ids = toc.entries.map(({ id }) => id);
    let frame = 0;
    const read = () => {
      frame = 0;
      if (pinned) return;
      const { scrollHeight } = document.documentElement;
      const ended = scrollY > 0 && innerHeight + scrollY >= scrollHeight - 2;
      const passed = ids.filter((id) => {
        const top = document.getElementById(id)?.getBoundingClientRect().top;
        return top !== undefined && top <= LINE;
      });
      current = (ended ? ids.at(-1) : passed.at(-1)) ?? ids[0] ?? '';
    };
    const later = () => {
      if (!pinned) frame ||= requestAnimationFrame(read);
    };
    const settle = () => {
      if (!pinned) return;
      const landed = resting(pinned);
      pinned = '';
      if (!landed) read();
    };
    const release = () => {
      pinned = '';
    };
    read();
    addEventListener('scroll', later, { passive: true });
    addEventListener('scrollend', settle, { passive: true });
    addEventListener('resize', later, { passive: true });
    addEventListener('wheel', release, { passive: true });
    addEventListener('touchmove', release, { passive: true });
    addEventListener('pointerdown', release, { passive: true });
    addEventListener('keydown', release);
    return () => {
      cancelAnimationFrame(frame);
      removeEventListener('scroll', later);
      removeEventListener('scrollend', settle);
      removeEventListener('resize', later);
      removeEventListener('wheel', release);
      removeEventListener('touchmove', release);
      removeEventListener('pointerdown', release);
      removeEventListener('keydown', release);
    };
  });

  function go(event: MouseEvent, id: string) {
    if (event.metaKey || event.ctrlKey || event.shiftKey || event.button) return;
    const target = document.getElementById(id);
    if (!target) return;
    event.preventDefault();
    current = id;
    pinned = 'onscrollend' in window && !resting(id) ? id : '';
    replaceState(`#${id}`, page.state);
    scrollTo({ top: restOf(target), behavior: motionLevel() === 'full' ? 'smooth' : 'instant' });
  }

  const follow = (id: string) => (el: HTMLElement) => {
    $effect(() => {
      if (id !== current) return;
      link = el;
      const scroller = el.closest<HTMLElement>('nav')!;
      const top = el.getBoundingClientRect().top - scroller.getBoundingClientRect().top;
      if (top < 48 || top > scroller.clientHeight - 48)
        scroller.scrollTop += top - scroller.clientHeight / 2;
    });
  };
</script>

{#if toc.entries.length > 1}
  <nav aria-labelledby="on-this-page">
    <p id="on-this-page">On this page</p>
    <div class="track">
      <span class="marker" aria-hidden="true" {@attach indicator(() => link, { axis: 'y' })}></span>
      {#each toc.entries as entry (entry.id)}
        <a
          href="#{entry.id}"
          aria-current={entry.id === current ? 'location' : undefined}
          onclick={(event) => go(event, entry.id)}
          {@attach follow(entry.id)}>{entry.title}</a
        >
      {/each}
    </div>
  </nav>
{/if}

<style>
  nav {
    position: sticky;
    top: var(--bar-height);
    max-height: calc(100dvh - var(--bar-height));
    padding-block: var(--space-8);
    overflow: hidden auto;
    scrollbar-width: none;
  }
  p {
    margin: 0 0 var(--space-2);
    padding-left: var(--space-3);
    color: var(--text-default);
    font-size: var(--text-callout);
    font-weight: var(--weight-medium);
    line-height: var(--lh-callout);
  }
  .track {
    position: relative;
    display: grid;
    box-shadow: inset 1px 0 var(--border-default);
  }
  a {
    display: block;
    padding: var(--space-1) var(--space-3);
    border-radius: calc(var(--radius-floor) * var(--corner-scale));
    corner-shape: var(--corner);
    color: var(--text-muted);
    font-size: var(--text-callout);
    line-height: var(--lh-callout);
    text-decoration: none;
    transition: color var(--fade-color) var(--curve-out);
  }
  a[aria-current] {
    color: var(--text-default);
  }
  @media (hover: hover) and (pointer: fine) {
    a:hover {
      color: var(--text-default);
    }
  }
  a:focus-visible {
    outline-offset: -2px;
  }
  .marker {
    position: absolute;
    top: 0;
    left: 0;
    opacity: 0;
    pointer-events: none;
  }
  .marker::before {
    position: absolute;
    inset: 0 auto 0 0;
    width: 2px;
    border-radius: 1px;
    background: var(--text-default);
    content: '';
  }
</style>
