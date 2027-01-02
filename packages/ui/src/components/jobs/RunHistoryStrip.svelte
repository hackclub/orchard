<script lang="ts">
  import { arrive, depart, reflow } from '../../motion/index';
  import { runStatus } from '../content/status';
  import type { JobRunMark, RunHistoryStripProps } from './types';
  import { tip } from '../overlays/tip.svelte';

  let { runs, href = undefined, slots = 10 }: RunHistoryStripProps = $props();

  const ordered = $derived(runs.slice(0, slots).reverse());
  const empty = $derived(Math.max(0, slots - ordered.length));
  const latest = $derived(ordered.at(-1)?.id);

  function toneOf({ status }: JobRunMark) {
    if (status === 'succeeded') return 'ok';
    if (status === 'failed' || status === 'timed_out') return 'fail';
    if (status === 'running' || status === 'pending') return 'live';
    return 'muted';
  }
  function newest(strip: HTMLElement) {
    void latest;
    let end = true;
    const pin = () => {
      if (end) strip.scrollLeft = strip.scrollWidth;
    };
    const moved = () => {
      end = strip.scrollLeft + strip.clientWidth >= strip.scrollWidth - 2;
    };
    pin();
    const sized = new ResizeObserver(pin);
    sized.observe(strip);
    strip.addEventListener('scroll', moved, { passive: true });
    return () => {
      sized.disconnect();
      strip.removeEventListener('scroll', moved);
    };
  }
  const name = (run: JobRunMark) => `Run #${run.number}, ${runStatus(run.status).label}`;
</script>

<ul
  class="strip"
  class:strip--linked={!!href}
  class:strip--brief={slots <= 10}
  aria-label="Recent runs"
  {@attach reflow()}
  {@attach newest}
>
  {#each { length: empty } as _, i (i)}
    <li aria-hidden="true" in:arrive out:depart><span class="bar bar--empty"></span></li>
  {/each}
  {#each ordered as run (run.id)}
    <li in:arrive out:depart>
      {#if href}
        <a
          class="bar bar--{toneOf(run)}"
          href={href(run)}
          {@attach tip(() => name(run))}
          aria-label={name(run)}
        ></a>
      {:else}
        <span
          class="bar bar--{toneOf(run)}"
          {@attach tip(() => name(run))}
          role="img"
          aria-label={name(run)}
        ></span>
      {/if}
    </li>
  {/each}
</ul>

<style>
  .strip {
    display: flex;
    align-items: center;
    justify-content: safe flex-end;
    min-width: 0;
    gap: var(--space-1);
    margin: 0;
    padding: 0;
    list-style: none;
  }
  .strip--linked {
    --target: 1.5rem;
    --pitch: var(--space-1);
    --bleed: calc(var(--pitch) / 2);
    --reach: calc((var(--target) - 18px) / 2);
    gap: var(--pitch);
    max-width: calc(100% + var(--bleed) * 2);
    margin: calc(var(--reach) * -1) calc(var(--bleed) * -1);
    padding: var(--reach) var(--bleed);
    overflow-x: auto;
    scrollbar-width: none;
  }
  @media (pointer: coarse) {
    .strip--linked {
      --target: 2.75rem;
      --pitch: calc(var(--target) - 6px);
    }
  }
  li {
    display: block;
    flex-shrink: 0;
  }
  @container (width < 28rem) {
    .strip--brief:not(.strip--linked) li:nth-last-child(n + 4) {
      display: none;
    }
  }
  @media (pointer: coarse) {
    @container (width < 60rem) {
      .strip--linked.strip--brief li:nth-last-child(n + 6) {
        display: none;
      }
    }
    @container (width < 44rem) {
      .strip--linked.strip--brief li:nth-last-child(n + 4) {
        display: none;
      }
    }
  }
  .bar {
    position: relative;
    display: block;
    width: 6px;
    height: 18px;
    border-radius: calc(var(--radius-floor) / 4 * var(--corner-scale));
    corner-shape: var(--corner);
    transition:
      background-color var(--fade-color) var(--curve-out),
      transform calc(var(--hover-out) * var(--motion-move)) var(--curve-out);
  }
  a.bar::after {
    content: '';
    position: absolute;
    inset: calc(var(--reach) * -1) calc(var(--bleed) * -1);
  }
  @media (hover: hover) and (pointer: fine) {
    a.bar:hover {
      transform: scaleY(calc(1 + 0.2 * var(--motion-move)));
    }
  }
  a.bar:focus-visible {
    outline: var(--focus-ring-width) solid var(--focus-ring-color);
    outline-offset: var(--focus-ring-offset);
    transform: scaleY(calc(1 + 0.2 * var(--motion-move)));
  }
  .bar--empty {
    background: var(--fill-medium);
  }
  .bar--ok {
    background: var(--green-fill);
  }
  .bar--fail {
    background: var(--status-error-solid);
  }
  .bar--live {
    background: var(--job-live);
  }
  .bar--muted {
    background: var(--border-strong);
  }
</style>
