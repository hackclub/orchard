<script lang="ts">
  import type { StatusBadgeProps } from '../../contracts';
  import StatusDot from './StatusDot.svelte';
  import { swap } from './swap.svelte';
  import { tip } from '../overlays/tip.svelte';

  let {
    meta,
    variant = 'subtle',
    tone = undefined,
    steps = undefined,
    tooltip = undefined,
    class: className = ''
  }: StatusBadgeProps = $props();
</script>

<span
  class="sb sb--{variant} sb--{tone ?? meta.kind} {className}"
  {@attach tip(() => tooltip ?? (meta.label.length > 32 ? meta.label : undefined))}
>
  {#if variant !== 'solid'}<StatusDot {meta} {tone} {steps} size={8} />{/if}
  <span class="sb-label" {@attach swap(() => meta.label, { size: true })}>{meta.label}</span>
</span>

<style>
  .sb {
    display: inline-flex;
    align-items: center;
    gap: var(--gap-control-sm);
    flex-shrink: 0;
    min-width: 0;
    max-width: 100%;
    height: 1.25rem;
    font-size: var(--text-micro);
    font-weight: var(--weight-medium);
    line-height: var(--lh-micro);
    letter-spacing: 0.01em;
    white-space: nowrap;
    transition:
      background-color var(--fade-color) var(--curve-out),
      color var(--fade-color) var(--curve-out);
  }
  .sb-label {
    text-box: trim-both cap alphabetic;
    min-width: 0;
    overflow-x: clip;
    text-overflow: ellipsis;
  }
  .sb--subtle,
  .sb--solid {
    padding: 0 var(--gap-control-sm);
    border-radius: calc(var(--radius-mark) * var(--corner-scale));
    corner-shape: var(--corner);
  }
  .sb--plain {
    height: auto;
    color: var(--text-default);
  }

  .sb--subtle.sb--success {
    background: var(--green-2);
    color: var(--green-9);
  }
  .sb--subtle.sb--warning,
  .sb--subtle.sb--progress {
    background: var(--amber-2);
    color: var(--amber-9);
  }
  .sb--subtle.sb--error {
    background: var(--red-2);
    color: var(--red-9);
  }
  .sb--subtle.sb--deploy {
    background: var(--status-deploy-bg);
    color: var(--status-deploy);
  }
  .sb--subtle.sb--info {
    background: var(--blue-2);
    color: var(--blue-9);
  }
  .sb--subtle.sb--neutral {
    background: var(--bg-active);
    color: var(--text-muted);
  }

  .sb--solid.sb--success {
    background: var(--green-solid);
    color: var(--on-solid);
  }
  .sb--solid.sb--warning,
  .sb--solid.sb--progress {
    background: var(--amber-solid);
    color: var(--on-solid);
  }
  .sb--solid.sb--error {
    background: var(--red-solid);
    color: var(--on-solid);
  }
  .sb--solid.sb--info {
    background: var(--blue-solid);
    color: var(--on-solid);
  }
  .sb--solid.sb--neutral {
    background: color-mix(in oklab, var(--neutral-8) 84%, black);
    color: var(--on-solid);
  }
  .sb--solid.sb--deploy {
    background: color-mix(in oklab, var(--status-deploy-solid) 86%, black);
    color: var(--on-solid);
  }
</style>
