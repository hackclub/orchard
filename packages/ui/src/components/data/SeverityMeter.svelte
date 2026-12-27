<script lang="ts">
  import { severityMeta } from './severity';
  import type { SeverityMeterProps } from './types';

  let {
    severity,
    label = true,
    quiet = false,
    class: className = ''
  }: SeverityMeterProps = $props();

  const meta = $derived(severityMeta(severity));
</script>

<span
  class="severity severity--{quiet ? 'quiet' : meta.tone} {className}"
  role={label ? undefined : 'img'}
  aria-label={label ? undefined : `${meta.label} severity`}
  title={label ? undefined : `${meta.label} severity`}
>
  <span class="bars" aria-hidden="true">
    {#each [1, 2, 3, 4] as step (step)}
      <span class="bar" class:bar--on={step <= meta.level}></span>
    {/each}
  </span>
  {#if label}<span class="label">{meta.label}</span>{/if}
</span>

<style>
  .severity {
    --on: var(--status-neutral-solid);
    display: inline-flex;
    align-items: center;
    gap: 0.5rem;
    min-width: 0;
    color: var(--text-muted);
    font-size: var(--text-callout);
    line-height: var(--lh-callout);
  }
  .severity--error {
    --on: var(--status-error-solid);
    color: var(--status-error);
  }
  .severity--warning {
    --on: var(--status-warning-solid);
    color: var(--text-default);
  }
  .bars {
    display: inline-flex;
    flex-shrink: 0;
    align-items: flex-end;
    gap: 0.125rem;
    height: 0.75rem;
  }
  .bar {
    width: 0.1875rem;
    border-radius: calc(var(--radius-floor) / 4 * var(--corner-scale));
    corner-shape: var(--corner);
    background: var(--border-strong);
  }
  .bar:nth-child(1) {
    height: 40%;
  }
  .bar:nth-child(2) {
    height: 60%;
  }
  .bar:nth-child(3) {
    height: 80%;
  }
  .bar:nth-child(4) {
    height: 100%;
  }
  .bar--on {
    background: var(--on);
  }
  .label {
    min-width: 0;
    overflow-x: clip;
    text-overflow: ellipsis;
    white-space: nowrap;
  }
</style>
