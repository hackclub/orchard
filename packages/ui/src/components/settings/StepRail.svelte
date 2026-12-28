<script lang="ts">
  import type { StatusMeta } from '../../contracts';
  import { statusMeta } from '../content/status';
  import StatusDot from '../content/StatusDot.svelte';
  import { arrive, depart, reflow, resize } from '../../motion/index';
  import { trail, unfold } from './motion.svelte';
  import { formatStepDuration, railStatus } from './steps';
  import type { RailStepStatus, StepRailProps } from './types';
  import { tip } from '../overlays/tip.svelte';

  let {
    steps,
    current = undefined,
    label = 'Build steps',
    onselect = undefined
  }: StepRailProps = $props();

  const META: Record<RailStepStatus, StatusMeta> = {
    queued: statusMeta('info', 'Queued'),
    running: statusMeta('progress', 'Running', true),
    done: statusMeta('success', 'Done'),
    failed: statusMeta('error', 'Failed'),
    skipped: statusMeta('neutral', 'Skipped')
  };

  const states = $derived(steps.map((s) => railStatus(s, current)));
</script>

<ol class="rail" aria-label={label} {@attach reflow()} {@attach resize()}>
  {#each steps as step, i (step.id)}
    {@const state = states[i]}
    <li class="step" class:step--select={!!onselect} data-state={state} in:arrive out:depart>
      <span class="trail" aria-hidden="true" {@attach trail(() => state)}></span>
      {#if onselect && state !== 'queued' && state !== 'skipped'}
        <button
          type="button"
          class="hit"
          aria-label="Show {step.label}"
          onclick={() => onselect?.(step.id)}
        ></button>
      {/if}
      <span class="dot"><StatusDot meta={META[state]} label={META[state].label} /></span>
      <span class="label" data-allow-clip {@attach tip(() => step.label)}>{step.label}</span>
      <span class="dur">
        {#if state === 'skipped'}
          Skipped
        {:else if state === 'queued'}
          Queued
        {:else if step.durationMs != null}
          {formatStepDuration(step.durationMs)}
        {/if}
      </span>
      {#if step.detail}<span class="detail" transition:unfold>{step.detail}</span>{/if}
    </li>
  {/each}
</ol>

<style>
  .rail {
    display: flex;
    flex-direction: column;
    margin: 0;
    padding: 0;
    list-style: none;
  }
  .step {
    display: grid;
    grid-template-columns: var(--rail-dot-col, 1rem) minmax(0, 1fr) auto;
    grid-template-areas:
      'dot label dur'
      '. detail detail';
    column-gap: var(--rail-gap, var(--gap-row));
    align-items: center;
    align-content: center;
    position: relative;
    min-height: var(--row-list);
    padding: var(--space-2) 0;
  }
  .trail {
    position: absolute;
    inset: var(--space-1) calc(var(--space-2) * -1);
    border-radius: calc(var(--radius-control) * var(--corner-scale));
    corner-shape: var(--corner);
    background: var(--bg-hover);
    opacity: 0;
    pointer-events: none;
  }
  .step[data-state='failed'] .trail {
    background: var(--status-error-bg);
  }
  .step[data-state='done'] .trail {
    background: var(--status-success-bg);
  }
  .hit {
    position: absolute;
    inset: var(--space-1) calc(var(--space-2) * -1);
    padding: 0;
    border: none;
    border-radius: calc(var(--radius-control) * var(--corner-scale));
    corner-shape: var(--corner);
    background: color-mix(in oklab, var(--neutral-10) 7%, transparent);
    opacity: 0;
    cursor: pointer;
    transition: opacity var(--fade-color) var(--curve-out);
  }
  .hit:focus-visible {
    opacity: 1;
  }
  @media (hover: hover) and (pointer: fine) {
    .hit:hover {
      opacity: 1;
    }
    .hit:hover ~ :is(.dot, .label, .dur, .detail) {
      translate: 0 calc(-1px * var(--motion-move));
    }
  }
  .hit:focus-visible ~ :is(.dot, .label, .dur, .detail) {
    translate: 0 calc(-1px * var(--motion-move));
  }
  .hit:active ~ :is(.dot, .label, .dur, .detail) {
    translate: 0 0;
  }
  .hit:focus-visible {
    outline: var(--focus-ring-width) solid var(--focus-ring-color);
    outline-offset: 0;
  }
  .dot,
  .label,
  .dur,
  .detail {
    position: relative;
    pointer-events: none;
    transition: translate calc(var(--spring-lift-duration) * var(--motion-move)) var(--spring-lift);
  }
  .step:not(:first-child) {
    box-shadow: inset 0 1px 0 var(--border-default);
  }
  .dot {
    grid-area: dot;
    display: grid;
    place-items: center;
    width: 100%;
    height: 1rem;
  }
  .label {
    grid-area: label;
    min-width: 0;
    overflow: hidden;
    white-space: nowrap;
    text-overflow: ellipsis;
    font-size: var(--text-body);
    line-height: var(--lh-body);
    color: var(--text-default);
    transition:
      color var(--fade-color) var(--curve-out),
      translate calc(var(--spring-lift-duration) * var(--motion-move)) var(--spring-lift);
  }
  .step[data-state='queued'] .label,
  .step[data-state='skipped'] .label {
    color: var(--text-muted);
  }
  .step[data-state='running'] .label,
  .step[data-state='failed'] .label {
    font-weight: var(--weight-medium);
  }
  .dur {
    grid-area: dur;
    font-size: var(--text-footnote);
    line-height: var(--lh-body);
    color: var(--text-muted);
    font-variant-numeric: tabular-nums;
    --rond: var(--rond-data);
    white-space: nowrap;
  }
  .detail {
    grid-area: detail;
    min-width: 0;
    font-size: var(--text-footnote);
    line-height: var(--lh-footnote);
    color: var(--text-muted);
    overflow-wrap: anywhere;
  }
  .step[data-state='failed'] .detail {
    color: var(--status-error);
  }
</style>
