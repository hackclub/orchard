<script lang="ts">
  import Icon from '../icons/Icon.svelte';
  import { untrack } from 'svelte';
  import { CircleAlert, Info, TriangleAlert, X } from '@lucide/svelte';
  import {
    arrive,
    carryOn,
    depart,
    lift,
    peek,
    staggerDelay,
    swipe,
    type Carried
  } from '../../motion/index';
  import { Button } from '../forms';
  import { keepFocus } from '../lists/focus';
  import Announcer from './Announcer.svelte';
  import { fold } from './motion.svelte';
  import { alertEvents } from './phase';
  import type { AlertStackProps, StackAlert } from './types';
  import { tip } from '../overlays/tip.svelte';

  let {
    alerts,
    label = 'Problems',
    open = false,
    ondismiss = undefined
  }: AlertStackProps = $props();

  const ICON = { error: CircleAlert, warning: TriangleAlert, info: Info };
  const RANK = { error: 0, warning: 1, info: 2 };
  const PEEK = 7;
  const LIMIT = 5;

  let hovering = $state(false);
  let pinned = $state(false);
  let focused = $state(false);
  let fanning = $state(false);
  let leaveTimer: ReturnType<typeof setTimeout> | undefined;

  const all = $derived(
    [...new Map(alerts.map((a) => [a.id, a])).values()].sort((a, b) => RANK[a.tone] - RANK[b.tone])
  );
  const sorted = $derived.by((): StackAlert[] => {
    if (all.length <= LIMIT) return all;
    const rest = all.slice(LIMIT - 1);
    return [
      ...all.slice(0, LIMIT - 1),
      {
        id: '__more',
        tone: rest[0].tone,
        title: `${rest.length} more`,
        hint: rest.map((a) => a.title).join(' · ')
      }
    ];
  });
  const many = $derived(sorted.length > 1);
  const spread = $derived(many && (open || hovering || pinned || focused));
  let fanned = untrack(() => spread);
  const counts = $derived(
    (['error', 'warning', 'info'] as const)
      .map((tone) => ({ tone, n: all.filter((a) => a.tone === tone).length }))
      .filter((c) => c.n > 0)
  );
  const tall = $derived(sorted.some((alert) => alert.actions?.length));

  $effect(() => {
    if (!many) pinned = false;
    if (!all.length) hovering = focused = false;
  });

  $effect.pre(() => {
    if (spread === fanned) return;
    fanned = spread;
    fanning = true;
    const timer = setTimeout(() => (fanning = false), 240);
    return () => clearTimeout(timer);
  });

  let section = $state<HTMLElement>();
  let before: HTMLElement | undefined;
  let speeds: [Element, Carried][] = [];
  const cards = () => [...(section?.querySelectorAll(':scope > .note') ?? [])];

  $effect.pre(() => {
    void [spread, sorted];
    speeds = untrack(() => cards().map((card) => [card, peek(card, ['transform'])]));
  });

  $effect(() => {
    void [spread, sorted];
    for (const [card, taken] of speeds) carryOn(card, taken, 'glide');
    speeds = [];
  });

  function delay(i: number) {
    if (!fanning) return 0;
    return spread ? staggerDelay(i) : staggerDelay(sorted.length - 1 - i) / 2;
  }

  function flyOff(node: HTMLElement, id: string) {
    if (sorted.some((alert) => alert.id === id)) return { duration: 0 };
    return depart(node, { toward: 'left' });
  }

  function enter(e: PointerEvent) {
    if (e.pointerType === 'touch') return;
    clearTimeout(leaveTimer);
    hovering = true;
  }

  function leave() {
    clearTimeout(leaveTimer);
    leaveTimer = setTimeout(() => (hovering = false), 160);
  }

  function place(i: number) {
    if (spread) return `translate3d(0, calc(${i} * (var(--card) + var(--gap))), 0)`;
    const depth = Math.min(i, 2);
    return `translate3d(0, ${depth * PEEK}px, 0) scale(${1 - depth * 0.025})`;
  }
</script>

<Announcer events={alertEvents(all)} />

{#if sorted.length}
  <div class="frame" transition:fold>
    <section
      bind:this={section}
      class="alerts"
      class:alerts--open={spread}
      class:alerts--many={many}
      class:alerts--spread={many && open}
      class:alerts--tall={tall}
      aria-label={label}
      style:--count={sorted.length}
      onpointerenter={enter}
      onpointerleave={leave}
      onfocusin={(e) => {
        focused = true;
        if (e.relatedTarget instanceof HTMLElement && !section?.contains(e.relatedTarget))
          before = e.relatedTarget;
      }}
      onfocusout={(e) => {
        if (!(e.currentTarget as HTMLElement).contains(e.relatedTarget as Node)) focused = false;
      }}
      {@attach keepFocus(() => before, '.end button')}
    >
      <span class="pad" aria-hidden="true"></span>
      {#each sorted as alert, i (alert.id)}
        {@const Glyph = ICON[alert.tone]}
        <div
          class="note note--{alert.tone}"
          class:note--back={!spread && i > 0}
          class:note--gone={!spread && i > 2}
          style:transform={place(i)}
          style:z-index={sorted.length - i}
          style:--fan="{delay(i)}ms"
          aria-hidden={!spread && i > 0 ? 'true' : undefined}
          inert={!spread && i > 0}
          in:arrive
          out:flyOff|global={alert.id}
          {@attach swipe({
            sides: () => ['left'],
            enabled: () => !!alert.dismissible && !!ondismiss && (spread || i === 0),
            ondismiss: () => ondismiss?.(alert.id)
          })}
        >
          <span class="icon"><Icon icon={Glyph} text="body" /></span>
          <p class="text" {@attach tip(() => alert.hint)}>
            <span class="title" {@attach tip(() => alert.title)}>{alert.title}</span>
            {#if alert.hint}<span class="hint">{alert.hint}</span>{/if}
          </p>
          {#if alert.actions?.length}<span class="acts">
              {#each alert.actions as act (act.label)}
                {#if act.href && act.external}
                  <Button
                    variant="secondary"
                    size="sm"
                    href={act.href}
                    target="_blank"
                    rel="noopener noreferrer">{act.label}</Button
                  >
                {:else if act.href}
                  <Button variant="secondary" size="sm" href={act.href}>{act.label}</Button>
                {:else}
                  <Button
                    variant={act.primary ? 'primary' : 'secondary'}
                    size="sm"
                    loading={act.loading}
                    disabled={act.loading}
                    onclick={act.onclick}>{act.label}</Button
                  >
                {/if}
              {/each}
            </span>{/if}
          {#if (i === 0 && many) || (alert.dismissible && ondismiss)}<span class="end">
              {#if i === 0 && many}
                <button
                  type="button"
                  class="counts"
                  aria-expanded={spread}
                  aria-label="{all.length} alerts, {pinned ? 'collapse' : 'keep open'}"
                  onclick={() => (pinned = !pinned)}
                  {@attach lift('control')}
                >
                  {#each counts as c (c.tone)}
                    {@const CountGlyph = ICON[c.tone]}
                    <span class="count count--{c.tone}"
                      ><Icon icon={CountGlyph} text="footnote" weight="medium" />{c.n}</span
                    >
                  {/each}
                </button>
              {:else}
                <Button
                  variant="ghost"
                  size="sm"
                  icon={X}
                  label="Dismiss {alert.title}"
                  onclick={() => ondismiss?.(alert.id)}
                />
              {/if}
            </span>{/if}
        </div>
      {/each}
    </section>
  </div>
{/if}

<style>
  .frame {
    position: relative;
    z-index: calc(var(--z-dropdown) - 1);
    flex-shrink: 0;
    container-type: inline-size;
  }
  .frame:has(> .alerts--spread) {
    z-index: auto;
  }
  .alerts {
    --card: 2.75rem;
    --gap: var(--space-2);
    --full: calc(var(--count) * (var(--card) + var(--gap)) - var(--gap));
    position: relative;
    height: var(--card);
    transition: height calc(var(--spring-glide-duration) * var(--motion-move)) var(--spring-glide);
  }
  .alerts--many {
    margin-bottom: var(--gap-control-sm);
  }
  .alerts--spread {
    height: var(--full);
  }
  .pad {
    position: absolute;
    inset: 0 0 auto;
    height: var(--card);
    pointer-events: none;
  }
  .alerts--open .pad {
    height: calc(var(--full) + 0.5rem);
    pointer-events: auto;
  }
  .note {
    --tone: var(--status-error);
    --tint: var(--status-error-bg);
    --radius-control-sm: max(var(--radius-floor), var(--radius-strip) - var(--space-2));
    position: absolute;
    inset: 0 0 auto;
    display: flex;
    align-items: center;
    gap: var(--gap-row);
    height: var(--card);
    padding: 0 var(--space-2) 0 var(--inset-strip);
    border-radius: calc(var(--radius-strip) * var(--corner-scale));
    corner-shape: var(--corner);
    background: linear-gradient(var(--tint), var(--tint)), var(--bg-surface);
    box-shadow: 0 1px 2px color-mix(in oklab, var(--neutral-10) 6%, transparent);
    transform-origin: 50% 0;
    touch-action: pan-y;
    transition:
      transform calc(var(--spring-glide-duration) * var(--motion-move)) var(--spring-glide)
        var(--fan, 0ms),
      opacity var(--fade-in) var(--curve-out),
      box-shadow var(--fade-in) var(--curve-out);
  }
  :global(html.motion-reduce) .note {
    transition-property: opacity, box-shadow;
  }
  @media (prefers-reduced-motion: reduce) {
    :global(html:not(.motion-full)) .note {
      transition-property: opacity, box-shadow;
    }
  }
  .note--warning {
    --tone: var(--status-warning);
    --tint: var(--status-warning-bg);
  }
  .note--info {
    --tone: var(--status-info);
    --tint: var(--status-info-bg);
  }
  .alerts--open .note {
    box-shadow: var(--shadow-floating);
  }
  .note--back > * {
    opacity: 0;
  }
  .note--back {
    background: linear-gradient(var(--tint), var(--tint)), var(--bg-sunken);
    box-shadow: 0 1px 2px color-mix(in oklab, var(--neutral-10) 8%, transparent);
  }
  .note--gone {
    opacity: 0;
  }
  .note > * {
    transition: opacity var(--fade-in) var(--curve-out);
  }
  .icon {
    display: flex;
    flex-shrink: 0;
    color: var(--tone);
  }
  .text {
    display: flex;
    flex-wrap: wrap;
    align-items: baseline;
    gap: var(--gap-related);
    max-height: var(--lh-callout);
    overflow-y: clip;
    flex: 1 1 auto;
    min-width: 0;
    margin: 0;
    font-size: var(--text-callout);
    line-height: var(--lh-callout);
  }
  .title {
    flex: 1 1 9rem;
    min-width: 0;
    max-width: max-content;
    overflow-x: clip;
    font-weight: var(--weight-semibold);
    color: var(--text-default);
    text-overflow: ellipsis;
    white-space: nowrap;
  }
  .hint {
    flex: 1 1 6rem;
    min-width: 0;
    overflow-x: clip;
    color: var(--text-muted);
    text-overflow: ellipsis;
    white-space: nowrap;
  }
  .acts {
    display: flex;
    align-items: center;
    gap: var(--gap-control-sm);
    flex-shrink: 0;
  }
  .end {
    display: flex;
    flex-shrink: 0;
  }
  .acts + .end {
    margin-left: -0.375rem;
  }
  @container (width < 32rem) {
    .alerts--tall {
      --card: 5rem;
    }
    .alerts--tall .note {
      display: grid;
      grid-template-columns: auto minmax(0, 1fr) auto;
      padding-inline: var(--inset-strip);
      align-content: center;
      gap: var(--space-1) var(--space-3);
    }
    .alerts--tall .text {
      grid-column: 2;
    }
    .alerts--tall .note > .end {
      grid-row: 1;
      grid-column: 3;
      margin-left: 0;
    }
    .alerts--tall .acts {
      grid-row: 2;
      grid-column: 2 / -1;
      min-width: 0;
    }
    .acts :global(.button) {
      flex: 0 1 auto;
      min-width: 0;
    }
  }
  @container (width < 16rem) {
    .count + .count {
      display: none;
    }
    .alerts--tall .acts {
      grid-column: 1 / -1;
    }
  }
  .counts {
    display: inline-flex;
    align-items: center;
    gap: calc(var(--space-2) + var(--space-1) / 2);
    height: 1.75rem;
    padding: 0 calc(var(--space-2) + var(--space-1) / 2);
    border: none;
    border-radius: calc(var(--radius-control-sm) * var(--corner-scale));
    corner-shape: var(--corner);
    background: color-mix(in oklab, var(--tone) 10%, transparent);
    cursor: pointer;
    --lift-shadow: none;
    --motion-also: background-color var(--fade-color) var(--curve-out);
  }
  .counts[aria-expanded='true'] {
    background: color-mix(in oklab, var(--tone) 16%, transparent);
  }
  @media (hover: hover) and (pointer: fine) {
    .counts:hover {
      background: color-mix(in oklab, var(--tone) 16%, transparent);
    }
  }
  .count {
    display: inline-flex;
    align-items: center;
    gap: var(--space-1);
    font-size: var(--text-callout);
    font-weight: var(--weight-semibold);
    font-variant-numeric: tabular-nums;
    --rond: var(--rond-data);
  }
  .count--error {
    color: var(--material-soft-error);
  }
  .count--warning {
    color: var(--material-soft-warning);
  }
  .count--info {
    color: var(--material-soft-info);
  }
  @media (pointer: coarse) {
    .counts {
      position: relative;
    }
    .counts::after {
      content: '';
      position: absolute;
      inset: -0.5rem 0;
    }
  }
  :global(html.motion-reduce) .alerts {
    transition: none;
  }
  @media (prefers-reduced-motion: reduce) {
    :global(html:not(.motion-full)) .alerts {
      transition: none;
    }
  }
</style>
