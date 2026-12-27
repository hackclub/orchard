<script lang="ts" generics="T extends PipelineStep = PipelineStep">
  import { Box, Container, FileCode } from 'lucide-svelte';
  import LiveDuration from './LiveDuration.svelte';
  import { arrive } from './motion.svelte';
  import StepRing from './StepRing.svelte';
  import type { PipelineStep, StepPipelineProps } from './types';

  let {
    steps,
    expandable = false,
    expanded = $bindable(-1),
    detail = undefined
  }: StepPipelineProps<T> = $props();

  const ICONS = { script: FileCode, app: Container, image: Box } as const;
  const uid = $props.id();
</script>

{#snippet face(step: T)}
  <StepRing status={step.runStep?.status ?? null} number={step.stepOrder} />
  <span class="name" title={step.name}>{step.name}</span>
  {#if step.summary}<span class="summary">{step.summary}</span>{/if}
  <span class="end">
    {#if step.runStep}
      <LiveDuration startedAt={step.runStep.startedAt} finishedAt={step.runStep.finishedAt} />
    {/if}
  </span>
{/snippet}

<div class="pipeline">
  {#each steps as step, i (step.stepOrder)}
    {@const Icon = ICONS[step.type]}
    {@const status = step.runStep?.status}
    {@const open = expandable && expanded === step.stepOrder}
    {@const look = [
      'card',
      (status === 'pending' || status === 'skipped') && 'card--dimmed',
      (status === 'failed' || status === 'timed_out') && 'card--failed',
      status === 'running' && 'card--running'
    ]}
    <div
      class="step"
      class:step--last={i === steps.length - 1}
      class:step--done={status === 'succeeded'}
      {@attach arrive(10, i)}
    >
      <span class="tag"><Icon size={11} aria-hidden="true" />{step.type}</span>
      {#if expandable}
        <button
          type="button"
          class={look}
          aria-expanded={open}
          aria-controls={open ? `${uid}-${step.stepOrder}` : undefined}
          onclick={() => (expanded = open ? -1 : step.stepOrder)}
        >
          {@render face(step)}
        </button>
      {:else}
        <div class={look}>{@render face(step)}</div>
      {/if}
      {#if open && detail}
        <div class="detail" id="{uid}-{step.stepOrder}" {@attach arrive(-8)}>
          {@render detail(step)}
        </div>
      {/if}
    </div>
  {/each}
</div>

<style>
  .pipeline {
    position: relative;
    display: flex;
    flex-direction: column;
    gap: 1.15rem;
    padding: 0.25rem 0;
  }
  .step {
    position: relative;
    min-width: 0;
  }
  .step:not(.step--last)::after {
    content: '';
    position: absolute;
    bottom: -1.15rem;
    left: calc(0.9rem + 10px);
    width: 0;
    height: 1.15rem;
    border-left: 2px dashed var(--border-default);
    transition: border-color var(--dur-base) var(--ease-out);
  }
  .step--done:not(.step--last)::after {
    border-left-style: solid;
    border-left-color: color-mix(in srgb, var(--job-done) 60%, var(--border-default));
  }
  .tag {
    position: relative;
    z-index: 1;
    display: inline-flex;
    align-items: center;
    gap: 0.25rem;
    margin-bottom: -1px;
    margin-left: 0.9rem;
    padding: 0.22rem 0.6rem 0.28rem;
    border: 1px solid var(--border-default);
    border-bottom: none;
    border-radius: 0.55rem 0.55rem 0 0;
    background: var(--bg-sunken);
    color: var(--text-muted);
    font-size: var(--text-micro);
    line-height: var(--lh-micro);
    font-weight: 600;
    letter-spacing: 0.08em;
    text-transform: uppercase;
    font-feature-settings: var(--font-features-caps);
    --rond: var(--rond-caps);
  }
  .card {
    position: relative;
    display: flex;
    align-items: center;
    gap: 0.65rem;
    width: 100%;
    padding: 0.75rem 1rem;
    border: none;
    border-radius: calc(var(--radius-card) * var(--corner-scale));
    corner-shape: var(--corner);
    background: var(--bg-surface);
    box-shadow: var(--shadow-raised);
    text-align: left;
    transition:
      box-shadow var(--dur-base) var(--ease-out),
      background-color var(--dur-base) var(--ease-out);
  }
  button.card {
    cursor: pointer;
  }
  .card--dimmed {
    box-shadow: none;
    opacity: 0.55;
  }
  .card--failed {
    background: color-mix(in srgb, var(--status-error) 4%, var(--bg-surface));
    box-shadow:
      0 1px 2px color-mix(in srgb, var(--status-error) 6%, transparent),
      0 6px 18px color-mix(in srgb, var(--status-error) 8%, transparent);
  }
  .card--running {
    background: color-mix(in srgb, var(--job-live) 3%, var(--bg-surface));
    box-shadow:
      0 1px 2px color-mix(in srgb, var(--job-live) 8%, transparent),
      0 6px 20px color-mix(in srgb, var(--job-live) 12%, transparent);
  }
  button.card:hover {
    box-shadow:
      0 2px 4px rgb(0 0 0 / 0.04),
      0 10px 28px rgb(0 0 0 / 0.08);
  }
  button.card:focus-visible {
    outline: var(--focus-ring-width) solid var(--focus-ring-color);
    outline-offset: var(--focus-ring-offset);
  }
  .name,
  .summary {
    min-width: 0;
    overflow-x: clip;
    text-overflow: ellipsis;
    white-space: nowrap;
  }
  .name {
    color: var(--text-default);
    font-size: var(--text-footnote);
    line-height: var(--lh-footnote);
    font-weight: 600;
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
    gap: 0.6rem;
    margin-left: auto;
  }
  .detail {
    margin: 0.45rem 0 0.25rem 2.4rem;
  }
</style>
