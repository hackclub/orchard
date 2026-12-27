<script lang="ts">
  import { RefreshCw } from 'lucide-svelte';
  import { focusable } from '../data/focusable';
  import type { StepLogsProps } from './types';

  let {
    text,
    running = false,
    truncated = false,
    loading = false,
    onrefresh = undefined,
    children = undefined
  }: StepLogsProps = $props();

  const FOLLOW = 60;

  let output = $state<HTMLElement>();
  let follow = true;

  $effect(() => {
    if (!text || !output || !follow) return;
    const el = output;
    const frame = requestAnimationFrame(() => (el.scrollTop = el.scrollHeight));
    return () => cancelAnimationFrame(frame);
  });

  function onscroll() {
    if (output) follow = output.scrollHeight - output.scrollTop - output.clientHeight <= FOLLOW;
  }
</script>

<div class="shell">
  <div class="logs">
    <div class="bar">
      <span class="label">
        {#if running}<span class="live"></span>{/if}
        stdout
      </span>
      {#if truncated}<span class="note">older output truncated</span>{/if}
      {#if onrefresh}
        <button
          type="button"
          class="refresh"
          aria-label="Refresh logs"
          onclick={onrefresh}
          disabled={loading}
        >
          <span class="icon" class:icon--busy={loading}><RefreshCw size={13} /></span>
        </button>
      {/if}
    </div>
    <pre
      class="output"
      {@attach focusable}
      aria-label="Output"
      bind:this={output}
      {onscroll}>{#if text}{#if children}{@render children()}{:else}{text.trimEnd()}{/if}{:else}<span
          class="empty">{text === null ? 'Loading…' : 'No output'}</span
        >{/if}</pre>
  </div>
</div>

<style>
  .shell {
    padding: 0.25rem;
    border-radius: calc(var(--radius-card) * var(--corner-scale));
    corner-shape: var(--corner);
    background: var(--bg-sunken);
  }
  .logs {
    overflow: hidden;
    border: 1px solid var(--console-edge);
    border-radius: var(--radius-md);
    background: var(--console-bg);
    box-shadow: inset 0 1px 1px color-mix(in srgb, var(--console-strong) 4%, transparent);
  }
  .bar {
    display: flex;
    align-items: center;
    gap: 0.6rem;
    padding: 0.4rem 0.75rem;
    border-bottom: 1px solid var(--console-edge);
    background: var(--console-quiet);
  }
  .label {
    display: inline-flex;
    align-items: center;
    gap: 0.4rem;
    margin-right: auto;
    color: var(--console-dim);
    font-family: var(--font-mono);
    font-size: var(--text-micro);
    line-height: var(--lh-micro);
    letter-spacing: 0.08em;
    text-transform: uppercase;
    font-feature-settings: var(--font-features-caps);
    --rond: var(--rond-caps);
  }
  .live {
    width: 6px;
    height: 6px;
    border-radius: var(--radius-pill);
    background: var(--hue-violet);
  }
  .note {
    color: var(--console-dim);
    font-size: var(--text-micro);
    line-height: var(--lh-micro);
  }
  .refresh {
    display: inline-flex;
    align-items: center;
    justify-content: center;
    width: 26px;
    height: 26px;
    padding: 0;
    border: none;
    border-radius: var(--radius-sm);
    background: none;
    color: var(--console-dim);
    cursor: pointer;
    transition:
      color var(--dur-fast) ease,
      background-color var(--dur-fast) ease;
  }
  .refresh:hover:not(:disabled) {
    background: var(--console-hover);
    color: var(--console-text);
  }
  .refresh:disabled {
    cursor: default;
  }
  .refresh:focus-visible,
  .output:focus-visible {
    outline: var(--focus-ring-width) solid var(--focus-ring-color);
    outline-offset: calc(-1 * var(--focus-ring-width));
  }
  .icon {
    display: inline-flex;
  }
  .icon--busy {
    animation: turn 1s linear infinite;
  }
  .output {
    max-height: 420px;
    margin: 0;
    padding: 0.75rem 1rem;
    overflow-y: auto;
    color: var(--console-text);
    font-family: var(--font-mono);
    font-size: var(--text-caption);
    line-height: 1.5;
    white-space: pre-wrap;
    overflow-wrap: anywhere;
  }
  .empty {
    color: var(--console-faint);
  }
  @keyframes turn {
    to {
      transform: rotate(360deg);
    }
  }
  @media (prefers-reduced-motion: reduce) {
    :global(:where(html:not(.motion-full):not(.motion-reduce))) .icon--busy {
      animation: none;
    }
  }
</style>
