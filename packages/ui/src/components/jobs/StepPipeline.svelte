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
    {#if step.runStep}
      <LiveDuration startedAt={step.runStep.startedAt} finishedAt={step.runStep.finishedAt} />
    {/if}
  </span>
{/snippet}

<div class="pipeline" {@attach reflow()}>
  {#each steps as step, i (step.stepOrder)}
    {@const phase = phaseOf(step)}
    {@const open = expandable && expanded === step.stepOrder}
    {@const type = TYPES[step.type]}
    <div class="step" data-phase={phase} in:arrive out:depart>
      <span class="tag" {@attach tip(() => type.label)}
        ><Icon icon={type.icon} size={11} />{step.type}</span
      >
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
    --wire: calc(var(--space-1) * 4.6);
    display: flex;
    flex-direction: column;
    min-width: 0;
    padding: var(--space-1) 0;
  }
  .step {
    position: relative;
    width: 100%;
    min-width: 0;
    container-type: inline-size;
  }
  .wire {
    display: block;
    width: 2px;
    height: var(--wire);
    margin-left: calc(var(--space-1) * 3.6 + 10px);
    overflow: clip;
    background: linear-gradient(var(--border-default) 50%, transparent 0) 0 0 / 100% var(--space-2);
  }
  .flow {
    display: block;
    height: 100%;
    background: color-mix(in srgb, var(--job-done) 60%, var(--border-default));
    transform: translateY(-101%);
    transition: transform calc(var(--spring-glide-duration) * var(--motion-move))
      var(--spring-glide);
  }
  .step[data-phase='done'] .flow {
    transform: none;
  }
  .tag {
    position: relative;
    z-index: 1;
    display: inline-flex;
    align-items: center;
    gap: var(--space-1);
    margin-bottom: -1px;
    margin-left: calc(var(--space-1) * 3.6);
    padding: calc(var(--space-1) * 0.88) calc(var(--space-1) * 2.4) calc(var(--space-1) * 1.12);
    border: 1px solid transparent;
    border-bottom: none;
    border-radius: calc(var(--radius-floor) * var(--corner-scale))
      calc(var(--radius-floor) * var(--corner-scale)) 0 0;
    corner-shape: var(--corner);
    background: var(--fill-soft);
    color: var(--text-muted);
    font-size: var(--text-micro);
    line-height: var(--lh-caption);
    font-weight: calc((var(--weight-medium) + var(--weight-semibold)) / 2);
    letter-spacing: calc(var(--track-caps) * 2);
    text-transform: uppercase;
    font-feature-settings: var(--font-features-caps);
    --rond: var(--rond-caps);
  }
  .card {
    --motion-also:
      background-color var(--fade-color) var(--curve-out),
      box-shadow var(--spring-lift-duration) var(--spring-lift),
      opacity var(--fade-color) var(--curve-out);
    position: relative;
    display: flex;
    align-items: center;
    gap: calc(var(--space-1) * 2.6);
    width: 100%;
    padding: var(--space-3) var(--space-4);
    border: none;
    border-radius: calc(var(--radius-inner, var(--radius-card)) * var(--corner-scale));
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
  .step:is([data-phase='pending'], [data-phase='skipped']) .card {
    box-shadow: none;
  }
  .step:is([data-phase='pending'], [data-phase='skipped']) .name {
    color: var(--text-muted);
  }
  .step[data-phase='failed'] .card {
    background: color-mix(in srgb, var(--status-error) 4%, var(--bg-surface));
    box-shadow:
      0 1px 2px color-mix(in srgb, var(--status-error) 6%, transparent),
      0 6px 18px color-mix(in srgb, var(--status-error) 8%, transparent);
  }
  .step[data-phase='running'] .card {
    background: color-mix(in srgb, var(--job-live) 3%, var(--bg-surface));
    box-shadow:
      0 1px 2px color-mix(in srgb, var(--job-live) 8%, transparent),
      0 6px 20px color-mix(in srgb, var(--job-live) 12%, transparent);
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
    font-size: var(--text-footnote);
    line-height: var(--lh-footnote);
    font-weight: calc((var(--weight-medium) + var(--weight-semibold)) / 2);
  }
  .summary {
    flex: 1;
    color: var(--text-muted);
    font-family: var(--font-mono);
    font-size: var(--text-caption);
    line-height: var(--lh-caption);
  }
  .end {
    display: flex;
    flex-shrink: 0;
    align-items: center;
    gap: calc(var(--space-1) * 2.4);
    margin-left: auto;
  }
  .detail {
    min-width: 0;
    margin: calc(var(--space-1) * 1.8) 0 var(--space-1) calc(var(--space-1) * 9.6);
  }
  @container (width < 26rem) {
    .detail {
      margin-left: 0;
    }
  }
  @container (width < 16rem) {
    .summary {
      display: none;
    }
  }
</style>
