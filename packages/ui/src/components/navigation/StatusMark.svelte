<script lang="ts">
  import { resize } from '../../motion/index';
  import type { StatusMeta } from '../../contracts';
  import Turn from './Turn.svelte';

  type Props = { meta: StatusMeta; dot?: boolean; onMaterial?: boolean };

  let { meta, dot = false, onMaterial = false }: Props = $props();
</script>

<span
  class="mark mark--{meta.kind}"
  class:mark--badge={!dot}
  class:mark--material={onMaterial}
  {@attach !dot && resize({ axis: 'width', change: 'content' })}
>
  <span class="dot" class:dot--pulse={meta.pulse}></span>
  {#if dot}<span class="sr">{meta.label}</span>{:else}<span class="text"
      ><Turn value={meta.label} /></span
    >{/if}
</span>

<style>
  .mark {
    --mark-solid: var(--status-neutral-solid);
    --mark-text: var(--status-neutral-mark);
    position: relative;
    display: inline-flex;
    flex-shrink: 0;
    align-items: center;
    gap: var(--gap-control-sm);
  }
  .mark--badge {
    height: 1.25rem;
    padding: 0 var(--space-2);
    border-radius: calc(var(--radius-mark) * var(--corner-scale));
    corner-shape: var(--corner);
    background: var(--bg-active);
    color: var(--text-muted);
    font-size: var(--text-caption);
    font-weight: var(--weight-medium);
    line-height: 1;
    white-space: nowrap;
    transition:
      background-color var(--fade-color) var(--curve-out),
      color var(--fade-color) var(--curve-out);
  }
  .mark--badge:global([data-resizing]) {
    overflow: clip;
  }
  .mark--success {
    --mark-solid: var(--status-success-solid);
    --mark-text: var(--status-success-mark);
  }
  .mark--warning {
    --mark-solid: var(--status-warning-solid);
    --mark-text: var(--status-warning-mark);
  }
  .mark--error {
    --mark-solid: var(--status-error-solid);
    --mark-text: var(--status-error-mark);
  }
  .mark--info {
    --mark-solid: var(--status-info-solid);
    --mark-text: var(--status-info-mark);
  }
  .mark--progress {
    --mark-solid: var(--status-progress-solid);
    --mark-text: var(--status-progress-mark);
  }
  .mark--badge.mark--success {
    background: var(--status-success-bg);
    color: var(--status-success);
  }
  .mark--badge.mark--warning {
    background: var(--status-warning-bg);
    color: var(--status-warning);
  }
  .mark--badge.mark--error {
    background: var(--status-error-bg);
    color: var(--status-error);
  }
  .mark--badge.mark--info {
    background: var(--status-info-bg);
    color: var(--status-info);
  }
  .mark--badge.mark--progress {
    background: var(--status-progress-bg);
    color: var(--status-progress);
  }
  .dot {
    width: 0.5rem;
    height: 0.5rem;
    border-radius: 50%;
    background: var(--mark-solid);
    transition: background-color var(--fade-color) var(--curve-out);
  }
  .mark--material .dot {
    background: color-mix(in oklab, var(--mark-text), var(--text-default) var(--mark-mix, 0%));
  }
  .dot--pulse {
    animation: pulse 1.2s ease-in-out infinite alternate;
  }
  .sr {
    position: absolute;
    width: 1px;
    height: 1px;
    overflow: hidden;
    clip-path: inset(50%);
    white-space: nowrap;
  }
  @keyframes pulse {
    to {
      opacity: 0.4;
    }
  }
  @media (prefers-reduced-motion: reduce) {
    .dot--pulse {
      animation: none;
    }
  }
</style>
