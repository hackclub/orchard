<script lang="ts">
  import { severityMeta } from './severity';
  import type { SeverityMeterProps } from './types';
  import { tip } from '../overlays/tip.svelte';

  let {
    severity,
    label = true,
    quiet = false,
    class: className = ''
  }: SeverityMeterProps = $props();

  const meta = $derived(severityMeta(severity));
  let word = $state<HTMLElement>();
  const cut = () => !!word && word.scrollWidth > word.clientWidth;
</script>

<span
  class="severity severity--{quiet ? 'quiet' : meta.tone} {className}"
  class:severity--top={meta.level === 4 && !quiet}
  role={label ? undefined : 'img'}
  aria-label={label ? undefined : `${meta.label} severity`}
  {@attach tip(() => (label && !cut() ? undefined : `${meta.label} severity`))}
>
  <span class="bars" aria-hidden="true">
    {#each [1, 2, 3, 4] as step (step)}
      <span class="bar" class:bar--on={step <= meta.level} style:--i={step - 1}></span>
    {/each}
  </span>
  {#if label}<span class="label" bind:this={word}>{meta.label}</span>{/if}
</span>

<style>
  .severity {
    --on: var(--status-neutral-solid);
    display: inline-flex;
    align-items: center;
    gap: var(--gap-control);
    min-width: 0;
    color: var(--text-muted);
    font-size: var(--text-callout);
    line-height: var(--lh-callout);
    transition: color var(--fade-color) var(--curve-out);
  }
  .severity--error {
    --on: var(--status-error-solid);
    color: var(--status-error);
  }
  .severity--warning {
    --on: var(--status-warning-solid);
  }
  .severity--quiet {
    --on: var(--border-strong);
    color: var(--text-faint);
  }
  .bars {
    display: inline-flex;
    flex-shrink: 0;
    align-items: flex-end;
    gap: 0.125rem;
    height: 0.625rem;
  }
  .bar {
    position: relative;
    width: 0.1875rem;
    border-radius: 1px;
    corner-shape: var(--corner);
    background: var(--border-strong);
  }
  .bar::after {
    content: '';
    position: absolute;
    inset: 0;
    border-radius: inherit;
    background: var(--on);
    opacity: 0;
    transform: scaleY(calc(1 - var(--motion-move)));
    transform-origin: bottom;
    transition:
      transform calc(var(--spring-pop-duration) * var(--motion-move)) var(--spring-pop),
      opacity var(--fade-in) var(--curve-out),
      background-color var(--fade-color) var(--curve-out);
    transition-delay: calc(var(--i) * var(--stagger-step));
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
  .bar--on::after {
    opacity: 1;
    transform: none;
  }
  .label {
    min-width: 0;
    overflow-x: clip;
    text-overflow: ellipsis;
    white-space: nowrap;
    text-box: trim-both cap alphabetic;
  }
  .severity--top .label {
    font-weight: var(--weight-medium);
  }
</style>
