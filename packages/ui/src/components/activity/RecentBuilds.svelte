<script lang="ts">
  import { untrack } from 'svelte';
  import { depart, lift, reflow } from '../../motion/index';
  import { Calm } from '../data/chart-motion.svelte';
  import NumberRoll from '../content/NumberRoll.svelte';
  import { Widget } from '../lists';
  import { motionLevel } from '../overlays/motion.svelte';
  import { EASE, FADE, tempo } from '../../tokens/springs';
  import ActivityMark from './ActivityMark.svelte';
  import PhaseBar from './PhaseBar.svelte';
  import { arrivals, sweepIn } from './motion.svelte';
  import {
    PHASE_BAR,
    ago,
    clock,
    phaseAt,
    phaseColor,
    phaseMiddle,
    phaseShares,
    phaseTime
  } from './phase';
  import type { ActivityPhase, RecentBuild, RecentBuildsProps } from './types';
  import { tip } from '../overlays/tip.svelte';

  let {
    builds,
    title = 'Recent builds',
    meta = undefined,
    limit = 4,
    mark = undefined
  }: RecentBuildsProps = $props();

  const featured = $derived(builds[0]);
  const rest = $derived(builds.slice(1, limit));
  const calm = new Calm(() => rest);
  const live = $derived(featured?.status.kind === 'progress');

  const featuredId = $derived(featured?.id);

  let now = $state(Date.now());
  let mountedAt = $state(Date.now());

  $effect(() => {
    void featuredId;
    if (live) mountedAt = Date.now();
  });

  $effect(() => {
    const id = setInterval(() => (now = Date.now()), live ? 1000 : 30_000);
    return () => clearInterval(id);
  });

  const phases = $derived(
    (featured?.phases ?? []).map((phase): ActivityPhase =>
      phase.live && live && !phase.since ? { ...phase, since: mountedAt } : phase
    )
  );
  const total = $derived(phases.reduce((sum, phase) => sum + phaseTime(phase, now), 0));
  const current = $derived(phases.find((phase) => phase.live) ?? phases.at(-1));

  const rise = arrivals();
  let caret = $state<HTMLElement>();
  let hovered = $state<string | null>(null);
  let caretShown = false;
  const focused = $derived(phases.find((phase) => phase.id === hovered));

  const full = (at: RecentBuild['at']) =>
    new Date(at).toLocaleString(undefined, { dateStyle: 'medium', timeStyle: 'short' });

  const shares = $derived(phaseShares(phases.map((phase) => phaseTime(phase, now))));

  const { inset } = PHASE_BAR;

  function pick(e: PointerEvent) {
    const { left, width } = (e.currentTarget as HTMLElement).getBoundingClientRect();
    hovered = phases[phaseAt(shares, e.clientX - left - inset, width - inset * 2)]?.id ?? null;
  }

  let swept = false;
  function sweepOnce(bar: HTMLElement) {
    if (swept) return;
    swept = true;
    sweepIn(bar);
  }

  function swap(el: HTMLElement) {
    let known = untrack(() => featuredId);
    $effect(() => {
      const id = featuredId;
      if (id === known) return;
      known = id;
      if (motionLevel() === 'off') return;
      for (const child of el.children)
        child.animate(
          { opacity: [0, 1] },
          { duration: FADE.long * tempo(), easing: EASE.out, fill: 'backwards' }
        );
    });
  }

  function hoverTrack(el: HTMLElement) {
    const leave = () => (hovered = null);
    el.addEventListener('pointermove', pick);
    el.addEventListener('pointerleave', leave);
    return () => {
      el.removeEventListener('pointermove', pick);
      el.removeEventListener('pointerleave', leave);
    };
  }

  $effect(() => {
    if (!caret) return;
    if (!focused) {
      caret.style.opacity = '0';
      return;
    }
    const room = caret.parentElement!.clientWidth - inset * 2;
    const middle = inset + phaseMiddle(shares, phases.indexOf(focused), room);
    caret.style.transform = `translateX(${middle}px)`;
    caret.style.opacity = '1';
  });
</script>

{#snippet face(build: RecentBuild, size: 'sm' | 'md')}
  {#if mark}{@render mark(build, size)}{:else}
    <ActivityMark title={build.title} image={build.image} icon={build.icon} {size} />
  {/if}
{/snippet}

<Widget {title} {meta}>
  {#if featured}
    <a
      class="live live--{featured.status.kind}"
      data-surface="card"
      href={featured.href}
      {@attach lift('row')}
      {@attach swap}
    >
      <span class="live-top">
        {@render face(featured, 'md')}
        <span class="live-text">
          <span class="live-app" {@attach tip(() => featured.title)}>{featured.title}</span>
          <span class="live-state">
            {#if live && current}
              <span class="phase-dot" style:--phase={phaseColor(current.tone)}></span>
              <span>{current.label}</span>
            {:else}
              <span>{featured.status.label}</span>
            {/if}
            {#if featured.context}<span class="faint project" {@attach tip(() => featured.context)}
                >· {featured.context}</span
              >{/if}
          </span>
        </span>
        {#if total}
          <span class="elapsed"><NumberRoll value={clock(total)} /></span>
        {:else if featured.duration}
          <span class="elapsed">{featured.duration}</span>
        {/if}
      </span>
      {#if phases.length > 1 && total > 0}
        <span class="phase-track" style:--bar="{PHASE_BAR.height}px" {@attach hoverTrack}>
          {#key featuredId}
            <PhaseBar
              {phases}
              {now}
              running={live}
              failed={featured.status.kind === 'error'}
              chosen={hovered}
              enter={sweepOnce}
            />
          {/key}
          <span class="caret" aria-hidden="true" bind:this={caret}></span>
        </span>
      {/if}
      <span class="live-foot">
        <span class="live-msg" {@attach tip(() => (focused ? undefined : featured.message))}
          >{#if focused}{focused.label} · {clock(
              phaseTime(focused, now)
            )}{:else if featured.branch}{featured.message}
            · {featured.branch}{:else}{featured.message}{/if}</span
        >
        {#if live && featured.eta}<span class="live-eta">{featured.eta}</span>{/if}
      </span>
    </a>
  {/if}
  {#if rest.length}
    <div class="list" {@attach reflow()} {@attach calm.watch}>
      {#each calm.shown as b (b.id)}
        <a class="row" href={b.href} out:depart {@attach lift('row')} {@attach rise()}>
          <span class="row-icon">{@render face(b, 'sm')}</span>
          <span class="row-app" {@attach tip(() => b.title)}>{b.title}</span>
          <span
            class="row-msg"
            class:row-msg--error={b.status.kind === 'error'}
            {@attach tip(() => (b.status.kind === 'error' ? undefined : b.message))}
            >{b.status.kind === 'error' ? b.status.label : b.message}</span
          >
          <span class="row-when"
            ><time datetime={new Date(b.at).toISOString()} {@attach tip(() => full(b.at))}
              >{ago(+new Date(b.at), now)}</time
            ></span
          >
        </a>
      {/each}
    </div>
  {/if}
</Widget>

<style>
  .live {
    display: flex;
    flex-direction: column;
    gap: calc(var(--space-3) + var(--space-1) / 2);
    margin: calc(var(--space-2) * -1);
    padding: var(--space-2);
    color: inherit;
    text-decoration: none;
  }
  .live,
  .row {
    border-radius: max(var(--radius-floor), var(--widget-r) - var(--widget-pad) + var(--space-2));
    corner-shape: var(--corner-capsule);
  }
  .live-top {
    display: flex;
    align-items: center;
    gap: var(--gap-row);
  }
  .live-text {
    display: flex;
    flex: 1;
    flex-direction: column;
    gap: 0.5rem;
    min-width: 0;
  }
  .live-app,
  .live-msg {
    overflow-x: clip;
    text-overflow: ellipsis;
    white-space: nowrap;
    text-box: trim-both cap alphabetic;
    padding-block: 0.3em;
    margin-block: -0.3em;
  }
  .live-app {
    font-size: var(--text-headline);
    font-weight: var(--weight-medium);
    letter-spacing: var(--track-at-24);
  }
  .live-state {
    display: flex;
    flex-wrap: wrap;
    align-items: center;
    gap: var(--space-4) 0.375rem;
    min-width: 0;
    height: 1cap;
    overflow: clip;
    overflow-clip-margin: 0.3em;
    white-space: nowrap;
    color: var(--text-muted);
    font-size: var(--text-callout);
  }
  .live-state > :global(*) {
    text-box: trim-both cap alphabetic;
  }
  .live--error .live-state {
    color: var(--status-error);
  }
  .faint {
    color: var(--text-faint);
  }
  .project {
    flex: 1 1 5rem;
    min-width: 0;
    overflow-x: clip;
    text-overflow: ellipsis;
  }
  .elapsed {
    flex-shrink: 0;
    color: var(--text-muted);
    font-size: var(--text-callout);
    font-variant-numeric: tabular-nums;
    --rond: var(--rond-data);
    text-box: trim-both cap alphabetic;
  }
  .phase-track {
    position: relative;
    display: block;
    padding-block: 0.5rem;
    margin-block: -0.5rem;
  }
  .caret {
    position: absolute;
    top: calc(0.5rem + var(--bar) + 3px);
    left: -3px;
    width: 6px;
    height: 3px;
    border-radius: var(--radius-pill);
    background: var(--text-muted);
    opacity: 0;
    pointer-events: none;
    transition: opacity var(--fade-in) var(--curve-out);
  }
  .phase-dot {
    width: 6px;
    height: 6px;
    flex-shrink: 0;
    border-radius: 50%;
    background: var(--phase);
  }
  .live-foot {
    display: flex;
    align-items: center;
    min-height: var(--lh-caption);
    justify-content: space-between;
    gap: var(--gap-row);
    margin-top: -0.25rem;
  }
  .live-msg {
    flex: 1;
    min-width: 0;
    color: var(--text-muted);
    font-size: var(--text-caption);
  }
  .live-eta {
    flex-shrink: 0;
    color: var(--text-faint);
    font-size: var(--text-caption);
    font-variant-numeric: tabular-nums;
    --rond: var(--rond-data);
  }
  .list {
    container: recent-builds / inline-size;
    display: grid;
    grid-template-columns:
      calc(2.25rem + var(--space-2)) minmax(0, max-content) minmax(0, 1fr)
      minmax(4rem, max-content);
    column-gap: var(--space-2);
    margin: 0 calc(var(--space-2) * -1) calc(var(--space-1) * -1);
    padding-top: calc(var(--space-2) + var(--space-1) / 2);
    background: linear-gradient(var(--border-strong), var(--border-strong)) center top /
      calc(100% - var(--space-4)) var(--hairline) no-repeat;
  }
  .row {
    display: grid;
    grid-column: 1 / -1;
    grid-template-columns: subgrid;
    align-items: center;
    height: 2rem;
    padding-inline: var(--space-2);
    color: inherit;
    font-size: var(--text-callout);
    text-decoration: none;
  }
  .row-icon {
    display: flex;
    justify-content: center;
  }
  .row-app {
    min-width: 0;
    margin-left: var(--space-1);
    overflow-x: clip;
    text-overflow: ellipsis;
    white-space: nowrap;
  }
  .row-msg {
    overflow-x: clip;
    text-overflow: ellipsis;
    white-space: nowrap;
    color: var(--text-muted);
  }
  @container recent-builds (width < 18rem) {
    .row-msg {
      display: none;
    }
  }
  .row-msg--error {
    color: var(--status-error);
  }
  .row-when {
    grid-column: 4;
    text-align: end;
    color: var(--text-faint);
    font-size: var(--text-caption);
    font-variant-numeric: tabular-nums;
    --rond: var(--rond-data);
  }
</style>
