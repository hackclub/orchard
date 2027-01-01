<script lang="ts" generics="T extends PipelineStep = PipelineStep">
  import Icon from '../icons/Icon.svelte';
  import { Box, Container, FileCode } from '@lucide/svelte';
  import { arrive, depart, lift, reflow, shared } from '../../motion/index';
  import { trail, unfold } from '../settings/motion.svelte';
  import LiveDuration from './LiveDuration.svelte';
  import StepRing from './StepRing.svelte';
  import type { PipelineStep, StepPipelineProps } from './types';
  import { tip } from '../overlays/tip.svelte';

  let {
    steps,
    expandable = false,
    expanded = $bindable(-1),
    detail = undefined
  }: StepPipelineProps<T> = $props();

  const TYPES = {
    script: { icon: FileCode, label: 'Script' },
    app: { icon: Container, label: 'App command' },
    image: { icon: Box, label: 'Custom image' }
  } as const;
  const uid = $props.id();

  function phaseOf(step: T) {
    const status = step.runStep?.status;
    if (!status) return 'idle';
    if (status === 'running' || status === 'pending') return status;
    if (status === 'succeeded') return 'done';
    return status === 'failed' || status === 'timed_out' ? 'failed' : 'skipped';
  }
</script>

{#snippet face(step: T, number: number)}
  {@const type = TYPES[step.type]}
  {@const Mark = type.icon}
  <span class="trail" aria-hidden="true" {@attach trail(() => step.runStep?.status)}></span>
  <StepRing status={step.runStep?.status ?? null} {number} />
  <span class="name" {@attach tip(() => step.name)}
    ><span {@attach expandable ? shared(`step:${uid}:${step.stepOrder}`) : undefined}
      >{step.name}</span
    ></span
  >
  {#if step.summary}<span class="summary" data-allow-clip {@attach tip(() => step.summary)}
      >{step.summary}</span
    >{/if}
  <span class="end">
    <span class="type"><Icon icon={Mark} text="footnote" /><span>{type.label}</span></span>
    {#if step.runStep}
      <LiveDuration startedAt={step.runStep.startedAt} finishedAt={step.runStep.finishedAt} />
    {/if}
  </span>
{/snippet}

<div class="pipeline" {@attach reflow()}>
  {#each steps as step, i (step.stepOrder)}
    {@const phase = phaseOf(step)}
    {@const open = expandable && expanded === step.stepOrder}
    <div class="step" data-phase={phase} in:arrive out:depart>
      {#if expandable}
        <button
          type="button"
          class="card"
          aria-expanded={open}
          aria-controls={open ? `${uid}-${step.stepOrder}` : undefined}
          onclick={() => (expanded = open ? -1 : step.stepOrder)}
          {@attach lift('card')}
        >
          {@render face(step, i + 1)}
        </button>
      {:else}
        <div class="card">{@render face(step, i + 1)}</div>
      {/if}
      {#if open && detail}
        <div class="detail" id="{uid}-{step.stepOrder}" transition:unfold>
          {@render detail(step)}
        </div>
      {/if}
      {#if i < steps.length - 1}
        <span class="wire" aria-hidden="true"><span class="flow"></span></span>
      {/if}
    </div>
  {/each}
</div>

<style>
  .pipeline {
    --wire: var(--space-4);
    display: flex;
    flex-direction: column;
    min-width: 0;
  }
  .step {
    position: relative;
    width: 100%;
    min-width: 0;
  }
  .wire {
    display: block;
    width: 2px;
    height: var(--wire);
    margin-left: calc(var(--card-pad) + 10px);
    overflow: clip;
    background: var(--border-default);
  }
  .flow {
    display: block;
    height: 100%;
    background: var(--job-done);
    transform: translateY(-101%);
    transition: transform calc(var(--spring-glide-duration) * var(--motion-move))
      var(--spring-glide);
  }
  .step[data-phase='done'] .flow {
    transform: none;
  }
  .card {
    --motion-also:
      background-color var(--fade-color) var(--curve-out),
      box-shadow var(--spring-lift-duration) var(--spring-lift),
      scale calc(var(--spring-lift-duration) * var(--motion-move)) var(--spring-lift);
    position: relative;
    display: flex;
    align-items: center;
    gap: var(--gap-row);
    width: 100%;
    min-height: var(--row-list-lg);
    padding: var(--space-2) var(--card-pad);
    border: none;
    border-radius: calc((var(--radius-card) - var(--inset-card)) * var(--corner-scale));
    corner-shape: var(--corner);
    background: var(--bg-surface);
    box-shadow: var(--shadow-raised);
    text-align: left;
  }
  div.card {
    transition: var(--motion-also);
  }
  button.card {
    cursor: pointer;
  }
  button.card:active :is(.name, .summary, .type) {
    color: var(--text-default);
  }
  .step:is([data-phase='pending'], [data-phase='skipped']) .card {
    background: var(--bg-sunken);
  }
  .step[data-phase='running'] .card {
    background: color-mix(in srgb, var(--job-live) 4%, var(--bg-surface));
    box-shadow: var(--shadow-lifted);
    scale: calc(1 + 0.01 * var(--motion-move));
  }
  .step[data-phase='failed'] .card {
    background: color-mix(in srgb, var(--status-error) 5%, var(--bg-surface));
  }
  .trail {
    position: absolute;
    inset: 0;
    border-radius: inherit;
    corner-shape: inherit;
    background: color-mix(in oklab, var(--job-live) 14%, transparent);
    opacity: 0;
    pointer-events: none;
  }
  .step[data-phase='done'] .trail {
    background: color-mix(in oklab, var(--job-done) 18%, transparent);
  }
  .step[data-phase='failed'] .trail {
    background: color-mix(in oklab, var(--status-error) 14%, transparent);
  }
  .name,
  .summary {
    min-width: 0;
    overflow-x: clip;
    text-overflow: ellipsis;
    white-space: nowrap;
  }
  .name > span {
    display: block;
    overflow-x: clip;
    text-overflow: ellipsis;
  }
  .name {
    color: var(--text-default);
    font-size: var(--text-body);
    line-height: var(--lh-body);
    font-weight: var(--weight-medium);
  }
  .step:is([data-phase='pending'], [data-phase='skipped']) .name {
    color: var(--text-muted);
  }
  .summary {
    flex: 1;
    color: var(--text-muted);
    font-family: var(--font-mono);
    font-size: var(--text-footnote);
    line-height: var(--lh-footnote);
  }
  .end,
  .type {
    display: flex;
    flex-shrink: 0;
    align-items: center;
  }
  .end {
    gap: var(--gap-row);
    margin-left: auto;
  }
  .type {
    gap: var(--gap-hint);
    color: var(--text-muted);
    font-size: var(--text-footnote);
    line-height: var(--lh-footnote);
  }
  @media (max-width: 48rem) {
    .summary,
    .type > span {
      display: none;
    }
  }
  .detail {
    margin: var(--gap-related) 0 0;
    min-width: 0;
  }
  .step:has(.detail) .wire {
    margin-top: var(--gap-related);
  }
  .step {
    container-type: inline-size;
  }
  @container (width < 26rem) {
    .summary {
      display: none;
    }
    .end {
      margin-left: auto;
    }
  }
</style>
