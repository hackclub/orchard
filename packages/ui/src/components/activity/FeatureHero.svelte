<script lang="ts">
  import { ArrowRight } from '@lucide/svelte';
  import { arrive, depart, reflow } from '../../motion/index';
  import { Button } from '../forms';
  import { motionLevel } from '../overlays/motion.svelte';
  import type { FeatureHeroProps } from './types';
  import { tip } from '../overlays/tip.svelte';

  let {
    items,
    action = 'Open',
    label = 'Featured',
    columns = 4,
    interval = 7000,
    index = $bindable(0),
    onselect = undefined
  }: FeatureHeroProps = $props();

  let hovered = $state(false);
  let focused = $state(false);
  let failed = $state<string | null>(null);

  const at = $derived(Math.max(0, Math.min(index, items.length - 1)));
  const current = $derived(items[at]);

  $effect(() => {
    if (hovered || focused || items.length < 2 || !interval || motionLevel() !== 'full') return;
    const from = at;
    const id = setInterval(() => {
      if (!document.hidden) go(from + 1);
    }, interval);
    return () => clearInterval(id);
  });

  function go(i: number) {
    index = (i + items.length) % items.length;
  }

  function choose(e: MouseEvent) {
    if (!onselect || e.metaKey || e.ctrlKey || e.shiftKey) return;
    e.preventDefault();
    onselect(current);
  }
</script>

{#if current}
  <div class="frame" style:--cols={columns}>
    <section
      class="hero"
      data-surface="card"
      aria-roledescription="carousel"
      aria-label={label}
      onpointerenter={() => (hovered = true)}
      onpointerleave={() => (hovered = false)}
      onfocusin={() => (focused = true)}
      onfocusout={() => (focused = false)}
      onkeydown={(e) => {
        if (e.key === 'ArrowRight') go(at + 1);
        if (e.key === 'ArrowLeft') go(at - 1);
      }}
    >
      <div class="copy" {@attach reflow()}>
        {#key current.id}
          <div class="words" in:arrive={{ change: 'content' }} out:depart={{ change: 'content' }}>
            {#if current.eyebrow}<p class="eyebrow">{current.eyebrow}</p>{/if}
            <h2 class="title">{current.title}</h2>
            {#if current.description}<p class="description">{current.description}</p>{/if}
          </div>
        {/key}
        <div class="actions">
          <Button variant="primary" href={current.href} iconRight={ArrowRight} onclick={choose}
            >{action}</Button
          >
        </div>
      </div>
      <div class="poster" aria-hidden="true">
        {#key current.id}
          <span
            class="poster-tile"
            in:arrive={{ change: 'content' }}
            out:depart={{ change: 'content' }}
          >
            {#if current.image && failed !== current.image}
              <img src={current.image} alt="" onerror={() => (failed = current.image ?? null)} />
            {:else}<span class="poster-letter">{[...current.title][0]}</span>{/if}
          </span>
        {/key}
      </div>
      {#if items.length > 1}
        <div class="dots" role="group" aria-label={label}>
          {#each items as item, i (item.id)}
            <button
              type="button"
              class="dot"
              class:dot--on={i === at}
              aria-current={i === at ? 'true' : undefined}
              aria-label={item.title}
              {@attach tip(() => item.title)}
              onclick={() => go(i)}
            ></button>
          {/each}
        </div>
      {/if}
    </section>
  </div>
{/if}

<style>
  .frame {
    container-type: inline-size;
  }
  .hero {
    --gap: var(--gap-card);
    --col: calc((100cqi - (var(--cols) - 1) * var(--gap)) / var(--cols));
    --inset: calc(var(--col) * 0.191);
    position: relative;
    display: grid;
    grid-template-columns: minmax(0, 1fr) var(--col);
    min-height: max(15rem, var(--col));
    border-radius: calc(var(--radius-card) * var(--corner-scale));
    corner-shape: var(--corner);
    background: var(--bg-surface);
    box-shadow: var(--shadow-raised);
  }
  .copy {
    display: flex;
    flex-direction: column;
    justify-content: center;
    gap: var(--gap-group);
    max-width: 34rem;
    padding: var(--space-6) 0 var(--space-6) var(--inset);
  }
  .words {
    display: flex;
    flex-direction: column;
    gap: var(--gap-related);
  }
  .eyebrow {
    margin: 0;
    font-size: var(--text-callout);
    line-height: var(--lh-callout);
    font-weight: var(--weight-medium);
    color: var(--text-muted);
  }
  .title {
    --rond: var(--rond-hero);
    margin: 0;
    font-size: var(--text-display);
    line-height: var(--lh-display);
    font-weight: var(--weight-semibold);
    letter-spacing: var(--track-display);
    text-wrap: balance;
  }
  .description {
    display: -webkit-box;
    margin: 0;
    overflow: hidden;
    font-size: var(--text-headline);
    line-height: var(--lh-headline);
    color: var(--text-muted);
    -webkit-line-clamp: 2;
    -webkit-box-orient: vertical;
    text-wrap: pretty;
  }
  .poster {
    display: grid;
    place-items: center;
  }
  .poster-tile img {
    width: 100%;
    height: 100%;
    object-fit: cover;
  }
  .poster-tile {
    display: grid;
    width: calc(var(--col) * 0.618);
    grid-template-rows: minmax(0, 1fr);
    aspect-ratio: 1;
    place-items: center;
    overflow: hidden;
    background: var(--bg-raised);
    border-radius: calc(var(--col) * 0.618 * 0.225 * var(--corner-scale));
    corner-shape: var(--corner);
    box-shadow:
      0 1px 2px color-mix(in oklab, var(--neutral-10) 6%, transparent),
      0 18px 40px -18px color-mix(in oklab, var(--neutral-10) 28%, transparent);
  }
  .poster-letter {
    font-size: calc(var(--col) * 0.25);
    font-weight: var(--weight-semibold);
    color: var(--text-muted);
  }
  .dots {
    position: absolute;
    right: 0;
    bottom: calc(var(--inset) / 2 - 0.21875rem);
    display: flex;
    justify-content: center;
    gap: var(--gap-label);
    width: var(--col);
  }
  .dot {
    position: relative;
    width: 0.4375rem;
    height: 0.4375rem;
    padding: 0;
    border: none;
    border-radius: var(--radius-pill);
    background: var(--neutral-5);
    cursor: pointer;
    transition:
      background-color var(--fade-color) var(--curve-out),
      transform calc(var(--spring-lift-duration) * var(--motion-move)) var(--spring-lift);
  }
  .dot::after {
    content: '';
    position: absolute;
    inset: -0.53125rem -0.1875rem;
  }
  .dot--on {
    background: var(--text-default);
  }
  .dot:focus-visible {
    transform: scale(calc(1 + 0.25 * var(--motion-move)));
    outline: var(--focus-ring-width) solid var(--focus-ring-color);
    outline-offset: var(--focus-ring-offset);
  }
  @media (pointer: coarse) {
    .dot::after {
      inset: -1.15rem -0.1875rem;
    }
  }
  @container (max-width: 40rem) {
    .hero {
      grid-template-columns: minmax(0, 1fr);
    }
    .copy {
      padding: var(--space-6);
    }
    .poster {
      display: none;
    }
    .dots {
      right: var(--space-6);
      bottom: var(--space-6);
      width: auto;
    }
  }
</style>
