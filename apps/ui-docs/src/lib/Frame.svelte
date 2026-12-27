<script lang="ts">
  import type { Snippet } from 'svelte';
  import { ChevronRight } from 'lucide-svelte';
  import Code from './Code.svelte';
  import CopyButton from './CopyButton.svelte';

  let {
    code,
    label = '',
    children
  }: { code?: string; label?: string; children: Snippet } = $props();

  const uid = $props.id();
  let open = $state(false);
</script>

<div class="frame-box">
  <div class="sheet">{@render children()}</div>
  {#if code}
    <div class="source">
      <button
        type="button"
        class="toggle"
        aria-expanded={open}
        aria-controls={uid}
        aria-label="Show code, {label}"
        onclick={() => (open = !open)}
      >
        <span class="chevron" data-open={open || undefined}><ChevronRight size={16} /></span>
        Show code
      </button>
      {#if open}
        <div class="copy"><CopyButton text={code} label="Copy code" /></div>
        <div id={uid} class="full" tabindex="0" role="region" aria-label="{label} code">
          <Code {code} />
        </div>
      {/if}
    </div>
  {/if}
</div>

<style>
  .frame-box {
    min-width: 0;
    overflow: clip;
    border: 1px solid var(--border-default);
    border-radius: calc(var(--radius-card) * var(--corner-scale));
    corner-shape: var(--corner);
    background: var(--bg-surface);
  }
  .sheet {
    display: grid;
    grid-template-columns: minmax(0, 1fr);
    gap: 2rem;
    padding: 1.5rem;
  }
  .sheet > :global(.justify-center) {
    justify-content: flex-start;
  }
  .sheet > :global(.justify-items-center) {
    justify-items: start;
  }
  .source {
    position: relative;
    border-top: 1px solid var(--border-default);
    background: var(--page);
  }
  .toggle {
    display: flex;
    align-items: center;
    gap: 0.625rem;
    width: 100%;
    height: 3rem;
    padding: 0 1.25rem;
    border: 0;
    background: none;
    color: var(--text-muted);
    font-size: var(--text-body);
    cursor: pointer;
  }
  .toggle:hover {
    color: var(--text-default);
  }
  .toggle:focus-visible,
  .full:focus-visible {
    outline-offset: -2px;
  }
  .chevron {
    display: flex;
    transition: transform var(--spring-snap-duration) var(--spring-snap);
  }
  .chevron[data-open] {
    transform: rotate(90deg);
  }
  .full {
    max-height: 28rem;
    padding: 0.5rem 1.5rem 1.5rem;
    overflow: auto;
  }
  .copy {
    position: absolute;
    top: 0.5rem;
    right: 0.75rem;
    z-index: 1;
  }
</style>
