<script lang="ts">
  import { Box, ChevronDown, ChevronUp, Container, FileCode, Plus, Trash2 } from 'lucide-svelte';
  import type { IconComponent } from '../../contracts';
  import { arrive } from './motion.svelte';
  import StepEditor from './StepEditor.svelte';
  import { emptyStepDraft } from './steps';
  import type { JobFormProps, JobStepDraft, JobStepType } from './types';

  let {
    steps = $bindable([]),
    deployments = []
  }: { steps?: JobStepDraft[]; deployments?: JobFormProps['deployments'] } = $props();

  const KINDS: { type: JobStepType; label: string; icon: IconComponent; size: number }[] = [
    { type: 'script', label: 'Script', icon: FileCode, size: 22 },
    { type: 'app', label: 'App command', icon: Container, size: 20 },
    { type: 'image', label: 'Custom image', icon: Box, size: 20 }
  ];
  const ICONS = { script: FileCode, app: Container, image: Box } as const;

  let opened = $state(steps.length === 1 ? 0 : -1);
  let choosing = $state(steps.length === 0);

  function add(type: JobStepType) {
    steps = [...steps, emptyStepDraft(type)];
    opened = steps.length - 1;
    choosing = false;
  }

  function remove(i: number) {
    steps = steps.toSpliced(i, 1);
    if (opened === i) opened = -1;
    else if (opened > i) opened -= 1;
  }

  function move(i: number, by: -1 | 1) {
    const j = i + by;
    steps = steps.with(i, steps[j]).with(j, steps[i]);
    if (opened === i) opened = j;
    else if (opened === j) opened = i;
  }

  const title = (step: JobStepDraft, i: number) => step.name.trim() || `Step ${i + 1}`;

  function summary(step: JobStepDraft) {
    if (step.type === 'script')
      return (
        step.script.split('\n').find((line) => line.trim() && !line.startsWith('#!')) ?? 'script'
      );
    if (step.type === 'image') return step.image || 'image';
    const app = deployments.find(({ id }) => id === step.deploymentId);
    return `${app?.name ?? 'app'}: ${step.command || '…'}`;
  }
</script>

<div class="list">
  {#each steps as step, i (i)}
    {@const TypeIcon = ICONS[step.type]}
    <div class="card" class:card--open={opened === i}>
      <div class="head">
        <button
          type="button"
          class="toggle"
          aria-expanded={opened === i}
          onclick={() => (opened = opened === i ? -1 : i)}
        >
          <span class="index">{i + 1}</span>
          <span class="type"><TypeIcon size={14} aria-hidden="true" /></span>
          <span class="name" title={step.name.trim() || undefined}>{title(step, i)}</span>
          {#if step.type === 'script'}<code>{step.scriptRuntime}</code>{/if}
          <span class="summary">{summary(step)}</span>
        </button>
        <span class="actions">
          <button
            type="button"
            class="act"
            aria-label="Move up"
            disabled={i === 0}
            onclick={() => move(i, -1)}
          >
            <ChevronUp size={14} />
          </button>
          <button
            type="button"
            class="act"
            aria-label="Move down"
            disabled={i === steps.length - 1}
            onclick={() => move(i, 1)}
          >
            <ChevronDown size={14} />
          </button>
          <button
            type="button"
            class="act act--danger"
            aria-label="Remove step"
            onclick={() => remove(i)}
          >
            <Trash2 size={14} />
          </button>
        </span>
      </div>
      {#if opened === i}
        <div class="body" {@attach arrive(-8)}>
          <StepEditor bind:step={steps[i]} index={i} {deployments} />
        </div>
      {/if}
    </div>
  {/each}

  {#if choosing || steps.length === 0}
    <div class="kinds">
      {#each KINDS as { type, label, icon: KindIcon, size } (type)}
        <button
          type="button"
          class="kind"
          class:kind--script={type === 'script'}
          onclick={() => add(type)}
        >
          <KindIcon {size} />
          <span class="kind-title">{label}</span>
          {#if type === 'script'}
            <span class="langs"><code>bash</code><code>python</code><code>node</code></span>
          {/if}
        </button>
      {/each}
    </div>
  {:else}
    <button type="button" class="add" onclick={() => (choosing = true)}>
      <Plus size={14} />
      Add step
    </button>
  {/if}
</div>

<style>
  .list {
    display: flex;
    flex-direction: column;
    gap: 0.6rem;
  }
  button {
    border: none;
    background: none;
    cursor: pointer;
  }
  button:focus-visible {
    outline: var(--focus-ring-width) solid var(--focus-ring-color);
    outline-offset: calc(-1 * var(--focus-ring-width));
  }
  .card {
    overflow: hidden;
    border-radius: calc(var(--radius-card) * var(--corner-scale));
    corner-shape: var(--corner);
    background: var(--bg-surface);
    box-shadow: var(--shadow-raised);
    transition: box-shadow var(--dur-base) var(--ease-out);
  }
  .card--open {
    box-shadow:
      0 2px 4px rgb(0 0 0 / 0.04),
      0 10px 28px rgb(0 0 0 / 0.07);
  }
  .head {
    display: flex;
    align-items: center;
    gap: 0.6rem;
    width: 100%;
    padding-right: 0.85rem;
  }
  .head:hover {
    background: var(--bg-sunken);
  }
  .toggle {
    display: flex;
    flex: 1;
    align-items: center;
    gap: 0.6rem;
    min-width: 0;
    padding: 0.65rem 0 0.65rem 0.85rem;
    text-align: left;
  }
  .index {
    display: inline-flex;
    flex-shrink: 0;
    align-items: center;
    justify-content: center;
    width: 20px;
    height: 20px;
    border-radius: var(--radius-pill);
    background: color-mix(in srgb, var(--job-live) 12%, var(--bg-surface));
    color: var(--text-default);
    font-size: var(--text-micro);
    line-height: var(--lh-micro);
    font-weight: 700;
  }
  .type {
    display: inline-flex;
    flex-shrink: 0;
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
  .actions {
    display: flex;
    flex-shrink: 0;
    align-items: center;
    gap: 0.15rem;
    margin-left: auto;
  }
  .act {
    display: inline-flex;
    align-items: center;
    justify-content: center;
    width: 26px;
    height: 26px;
    padding: 0;
    border-radius: var(--radius-sm);
    color: var(--text-muted);
    transition:
      background-color var(--dur-fast) ease,
      color var(--dur-fast) ease;
  }
  .act:hover:not(:disabled) {
    background: var(--bg-surface);
    color: var(--text-default);
  }
  .act:disabled {
    opacity: 0.35;
    cursor: default;
  }
  .act--danger:hover:not(:disabled) {
    background: color-mix(in srgb, var(--status-error) 10%, transparent);
    color: var(--status-error);
  }
  .body {
    padding: 1rem 0.85rem 1.1rem;
    border-top: 1px solid var(--border-default);
  }
  code {
    padding: 0.1rem 0.35rem;
    border: 1px solid var(--border-default);
    border-radius: var(--radius-xs);
    background: var(--bg-sunken);
    color: var(--text-default);
    font-family: inherit;
    font-size: var(--text-caption);
    line-height: var(--lh-caption);
    font-feature-settings: var(--font-features-ident);
    --rond: var(--rond-ident);
  }
  .kinds {
    display: grid;
    grid-template-columns: repeat(3, 1fr);
    gap: 0.6rem;
  }
  @media (max-width: 720px) {
    .kinds {
      grid-template-columns: 1fr;
    }
  }
  .kind {
    display: flex;
    flex-direction: column;
    align-items: flex-start;
    gap: 0.25rem;
    padding: 1rem;
    border: 1px dashed var(--border-strong);
    border-radius: calc(var(--radius-card) * var(--corner-scale));
    corner-shape: var(--corner);
    background: var(--bg-sunken);
    color: var(--text-muted);
    text-align: left;
    transition:
      border-color var(--dur-fast) ease,
      color var(--dur-fast) ease,
      transform var(--spring-snap-duration) var(--spring-snap);
  }
  .kind--script {
    border-style: solid;
    background: color-mix(in srgb, var(--job-live) 7%, var(--bg-surface));
    color: var(--text-default);
  }
  .kind:hover {
    border-color: color-mix(in srgb, var(--job-live) 45%, var(--border-default));
    color: var(--text-default);
    transform: translateY(-2px);
  }
  :global(html:is(.motion-reduce, .motion-off)) .kind:hover {
    transform: none;
  }
  @media (prefers-reduced-motion: reduce) {
    :global(html:not(.motion-full)) .kind:hover {
      transform: none;
    }
  }
  .kind-title {
    color: var(--text-default);
    font-size: var(--text-footnote);
    line-height: var(--lh-footnote);
    font-weight: 600;
  }
  .langs {
    display: inline-flex;
    gap: 0.25rem;
  }
  .add {
    display: inline-flex;
    align-items: center;
    align-self: flex-start;
    gap: 0.4rem;
    padding: 0.45rem 0.8rem;
    border: 1px dashed var(--border-default);
    border-radius: var(--radius-md);
    color: var(--text-muted);
    font-size: var(--text-footnote);
    line-height: var(--lh-footnote);
    font-weight: 600;
    transition:
      color var(--dur-fast) ease,
      border-color var(--dur-fast) ease;
  }
  .add:hover {
    border-color: var(--text-muted);
    color: var(--text-default);
  }
</style>
