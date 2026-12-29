<script lang="ts">
  import { lift, press, resize } from '@orchardlabs/ui';
  import { ChevronRight, Minus, Plus } from 'lucide-svelte';

  let replicas = $state(3);
  let sleeps = $state(true);
  let open = $state(false);
  const uid = $props.id();
</script>

<div class="press">
  <div class="stepper" role="group" aria-label="Replicas">
    <button
      type="button"
      class="step"
      aria-label="Fewer replicas"
      disabled={replicas <= 1}
      onclick={() => (replicas -= 1)}
      {@attach lift('control')}
      {@attach press('control')}
    >
      <Minus size={16} aria-hidden="true" />
    </button>
    <output class="count tabular-nums" aria-live="polite">{replicas} replicas</output>
    <button
      type="button"
      class="step"
      aria-label="More replicas"
      disabled={replicas >= 9}
      onclick={() => (replicas += 1)}
      {@attach lift('control')}
      {@attach press('control')}
    >
      <Plus size={16} aria-hidden="true" />
    </button>
  </div>

  <button
    type="button"
    class="line"
    aria-pressed={sleeps}
    onclick={() => (sleeps = !sleeps)}
    {@attach lift('row')}
  >
    <span>Sleep when idle</span>
    <span class="state" data-on={sleeps || undefined}>{sleeps ? 'On' : 'Off'}</span>
  </button>

  <div class="more">
    <button
      type="button"
      class="line"
      aria-expanded={open}
      aria-controls={uid}
      onclick={() => (open = !open)}
      {@attach lift('row')}
    >
      <span>Build settings</span>
      <span class="chevron" data-open={open || undefined}>
        <ChevronRight size={16} aria-hidden="true" />
      </span>
    </button>
    <div class="fold" data-open={open || undefined} inert={!open} {@attach resize()}>
      <dl id={uid} class="settings">
        <div>
          <dt>Builder</dt>
          <dd>Dockerfile</dd>
        </div>
        <div>
          <dt>Context</dt>
          <dd class="font-mono">apps/storefront</dd>
        </div>
      </dl>
    </div>
  </div>
</div>

<style>
  .press {
    display: grid;
    gap: var(--space-6);
    align-items: start;
  }
  .stepper {
    display: flex;
    align-items: center;
    gap: var(--gap-control);
  }
  .step {
    display: grid;
    place-items: center;
    width: var(--control-md);
    height: var(--control-md);
    border-radius: calc(var(--radius-control) * var(--corner-scale));
    corner-shape: var(--corner);
    background: var(--bg-surface);
    box-shadow: inset 0 0 0 1px var(--border-default);
    color: var(--text-default);
    cursor: pointer;
  }
  .step:disabled {
    color: var(--text-faint);
    cursor: default;
  }
  .count {
    min-width: 5.5rem;
    color: var(--text-default);
    font-size: var(--text-callout);
    text-align: center;
  }
  .line {
    display: flex;
    align-items: center;
    justify-content: space-between;
    gap: var(--space-3);
    width: 100%;
    height: 2.5rem;
    padding: 0 var(--space-3);
    border-radius: calc(var(--radius-control) * var(--corner-scale));
    corner-shape: var(--corner);
    background: var(--bg-surface);
    box-shadow: inset 0 0 0 1px var(--border-default);
    color: var(--text-default);
    font-size: var(--text-callout);
    text-align: left;
    cursor: pointer;
  }
  .state {
    color: var(--text-muted);
    font-size: var(--text-footnote);
  }
  .state[data-on] {
    color: var(--status-success);
  }
  .chevron {
    display: grid;
    color: var(--text-muted);
    transition: rotate var(--spring-snap-duration) var(--spring-snap);
  }
  .chevron[data-open] {
    rotate: 90deg;
  }
  .more {
    display: grid;
  }
  .fold {
    height: 0;
    overflow: clip;
    opacity: 0;
    transition: opacity var(--fade-out) var(--curve-in);
  }
  .fold[data-open] {
    height: auto;
    opacity: 1;
    transition: opacity var(--fade-in) var(--curve-out);
  }
  .settings {
    display: grid;
    gap: var(--space-1);
    padding: var(--space-2) var(--space-3) 0;
    font-size: var(--text-footnote);
  }
  .settings > div {
    display: flex;
    justify-content: space-between;
    gap: var(--space-3);
  }
  dt {
    color: var(--text-muted);
  }
  dd {
    color: var(--text-default);
  }
  @media (width >= 48rem) {
    .press {
      grid-template-columns: repeat(3, minmax(0, 1fr));
    }
  }
</style>
