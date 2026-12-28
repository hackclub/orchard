<script lang="ts">
  import type { StatusMeta } from '../../contracts';

  let { meta, dot = false }: { meta: StatusMeta; dot?: boolean } = $props();
</script>

<span class="mark mark--{meta.kind}" class:mark--badge={!dot}>
  <span class="dot" class:dot--pulse={meta.pulse}></span>
  <span class={dot ? 'sr' : 'text'}>{meta.label}</span>
</span>

<style>
  .mark {
    --mark-solid: var(--status-neutral-solid);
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
  }
  .mark--success {
    --mark-solid: var(--status-success-solid);
  }
  .mark--warning {
    --mark-solid: var(--status-warning-solid);
  }
  .mark--error {
    --mark-solid: var(--status-error-solid);
  }
  .mark--info {
    --mark-solid: var(--status-info-solid);
  }
  .mark--progress {
    --mark-solid: var(--status-progress-solid);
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
