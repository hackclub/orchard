<script lang="ts">
  import Icon from '../icons/Icon.svelte';
  import { Box, ChevronDown, ChevronUp, Container, FileCode, Plus, Trash2 } from '@lucide/svelte';
  import { tick, untrack } from 'svelte';
  import type { IconComponent } from '../../contracts';
  import { arrive, depart, group, lift, reflow } from '../../motion/index';
  import Button from '../forms/Button.svelte';
  import IconButton from '../forms/IconButton.svelte';
  import { rowKeys } from '../settings/keys';
  import { appear, moveFocus, unfold } from '../settings/motion.svelte';
  import StepEditor from './StepEditor.svelte';
  import { emptyStepDraft } from './steps';
  import type { JobFormProps, JobStepDraft, JobStepType } from './types';
  import { tip } from '../overlays/tip.svelte';

  let {
    steps = $bindable([]),
    deployments = []
  }: { steps?: JobStepDraft[]; deployments?: JobFormProps['deployments'] } = $props();

  const KINDS: { type: JobStepType; label: string; icon: IconComponent }[] = [
    { type: 'script', label: 'Script', icon: FileCode },
    { type: 'app', label: 'App command', icon: Container },
    { type: 'image', label: 'Custom image', icon: Box }
  ];
  const ICONS = { script: FileCode, app: Container, image: Box } as const;

  let list = $state<HTMLElement>();
  const { keysOf, plan, fresh } = rowKeys<JobStepDraft>();
  const keys = $derived(keysOf(steps));
  let opened = $state(untrack(() => (steps.length === 1 ? keys[0] : -1)));
  let choosing = $state(steps.length === 0);

  function choose() {
    moveFocus(list, 0, '.kind');
    choosing = true;
  }

  function add(type: JobStepType) {
    moveFocus(list, steps.length, '.head > .toggle');
    const id = fresh();
    plan([...keys, id]);
    steps = [...steps, emptyStepDraft(type)];
    opened = id;
    choosing = false;
  }

  function remove(i: number) {
    moveFocus(list, i, '[data-step-remove] button');
    plan(keys.toSpliced(i, 1));
    steps = steps.toSpliced(i, 1);
  }

  function move(i: number, by: -1 | 1) {
    const j = i + by;
    const held = document.activeElement;
    plan(keys.with(i, keys[j]).with(j, keys[i]));
    steps = steps.with(i, steps[j]).with(j, steps[i]);
    tick().then(() => {
      if (!(held instanceof HTMLButtonElement) || !list?.contains(held)) return;
      const other = held.closest('.actions')?.querySelector<HTMLElement>('button:not(:disabled)');
      (held.disabled ? other : held)?.focus();
    });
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

<div class="list" bind:this={list} {@attach reflow()}>
  {#each steps as step, i (keys[i])}
    {@const TypeIcon = ICONS[step.type]}
    {@const open = opened === keys[i]}
    <div class="card" class:card--open={open} data-step-row in:arrive out:depart>
      <div class="head">
        <button
          type="button"
          class="toggle"
          aria-expanded={open}
          onclick={() => (opened = open ? -1 : keys[i])}
          {@attach lift('row')}
        >
          <span class="index">{i + 1}</span>
          <span class="type"><Icon icon={TypeIcon} text="footnote" /></span>
          <span class="name" {@attach tip(() => step.name.trim() || undefined)}
            >{title(step, i)}</span
          >
          {#if step.type === 'script'}<code>{step.scriptRuntime}</code>{/if}
          <span class="summary">{summary(step)}</span>
        </button>
        <span class="actions">
          <IconButton
            size="sm"
            icon={ChevronUp}
            label="Move up"
            disabled={i === 0}
            onclick={() => move(i, -1)}
          />
          <IconButton
            size="sm"
            icon={ChevronDown}
            label="Move down"
            disabled={i === steps.length - 1}
            onclick={() => move(i, 1)}
          />
          <span data-step-remove>
            <IconButton size="sm" icon={Trash2} label="Remove step" onclick={() => remove(i)} />
          </span>
        </span>
      </div>
      {#if open}
        <div class="body" transition:unfold>
          <StepEditor bind:step={steps[i]} index={i} {deployments} />
        </div>
      {/if}
    </div>
  {/each}

  {#if choosing || steps.length === 0}
    <div class="kinds" data-list-add in:appear {@attach group('dim')}>
      {#each KINDS as { type, label, icon: KindIcon } (type)}
        <button type="button" class="kind" onclick={() => add(type)} {@attach lift('tile')}>
          <Icon icon={KindIcon} box={40} />
          <span class="kind-title">{label}</span>
          {#if type === 'script'}
            <span class="langs"><code>bash</code><code>python</code><code>node</code></span>
          {/if}
        </button>
      {/each}
    </div>
  {:else}
    <div class="add" data-list-add in:appear>
      <Button size="sm" icon={Plus} onclick={choose}>Add step</Button>
    </div>
  {/if}
</div>

<style>
  .list {
    display: flex;
    flex-direction: column;
    gap: var(--gap-control);
  }
  .card {
    --step-r: var(--radius-strip);
    border-radius: var(--step-r);
    corner-shape: var(--corner-capsule);
    background: var(--fill-quiet);
    transition: background-color var(--fade-color) var(--curve-out);
  }
  .card--open {
    background: var(--bg-surface);
  }
  .head {
    display: flex;
    align-items: center;
    gap: var(--gap-control);
    padding: var(--space-1) var(--space-2) var(--space-1) var(--space-1);
  }
  .toggle {
    display: flex;
    flex: 1;
    align-items: center;
    gap: var(--gap-control);
    min-width: 0;
    height: calc(var(--row-list) - var(--space-1) * 2);
    padding: 0 var(--space-2);
    border: none;
    border-radius: calc(var(--step-r) - var(--space-1));
    corner-shape: var(--corner-capsule);
    background: none;
    text-align: left;
    cursor: pointer;
  }
  .index {
    flex-shrink: 0;
    min-width: 1rem;
    color: var(--text-muted);
    font-size: var(--text-footnote);
    line-height: var(--lh-footnote);
    font-weight: var(--weight-medium);
    font-variant-numeric: tabular-nums;
    --rond: var(--rond-data);
    text-align: center;
  }
  .type {
    display: inline-flex;
    flex-shrink: 0;
    color: var(--text-muted);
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
    font-size: var(--text-body);
    line-height: var(--lh-body);
    font-weight: var(--weight-medium);
  }
  .summary {
    flex: 1;
    color: var(--text-muted);
    font-family: var(--font-mono);
    font-size: var(--text-footnote);
    line-height: var(--lh-footnote);
  }
  .actions {
    display: flex;
    flex-shrink: 0;
    align-items: center;
    gap: var(--gap-control);
  }
  .body {
    padding: var(--card-pad);
    background: linear-gradient(var(--border-default), var(--border-default)) no-repeat 0 0 / 100%
      1px;
  }
  code {
    flex-shrink: 0;
    padding: 0 var(--space-1);
    border-radius: calc(var(--radius-floor) * var(--corner-scale));
    corner-shape: var(--corner);
    background: var(--fill-soft);
    color: var(--text-muted);
    font-family: var(--font-mono);
    font-size: var(--text-footnote);
    line-height: var(--lh-footnote);
  }
  .toggle:active code,
  .kind:active code {
    color: var(--text-default);
  }
  @media (hover: hover) and (pointer: fine) {
    .toggle:hover code {
      color: var(--text-default);
    }
  }
  .kinds {
    display: grid;
    grid-template-columns: repeat(3, minmax(0, 1fr));
    gap: var(--gap-row);
  }
  @media (max-width: 48rem) {
    .kinds {
      grid-template-columns: minmax(0, 1fr);
      gap: var(--gap-control);
    }
    .toggle code,
    .summary {
      display: none;
    }
  }
  .kind {
    display: flex;
    flex-direction: column;
    align-items: flex-start;
    gap: var(--gap-control);
    padding: var(--card-pad-sm);
    border: none;
    border-radius: calc(var(--radius-card) * var(--corner-scale));
    corner-shape: var(--corner);
    background: var(--bg-surface);
    box-shadow: var(--shadow-raised);
    color: var(--text-muted);
    text-align: left;
    cursor: pointer;
  }
  .kind-title {
    color: var(--text-default);
    font-size: var(--text-body);
    line-height: var(--lh-body);
    font-weight: var(--weight-medium);
  }
  .langs {
    display: inline-flex;
    gap: var(--gap-hint);
  }
  @media (pointer: coarse) {
    .head {
      gap: var(--gap-row);
    }
    .toggle {
      height: 2.75rem;
    }
    .actions {
      gap: var(--space-4);
    }
  }
  .head {
    container-type: inline-size;
  }
  @container (width < 42rem) {
    .summary {
      display: none;
    }
  }
  @container (width < 18rem) {
    .toggle {
      gap: var(--space-1);
      padding-inline: var(--space-1);
    }
    .toggle :is(.index, .type, code) {
      display: none;
    }
    .actions {
      gap: var(--space-1);
    }
  }
</style>
