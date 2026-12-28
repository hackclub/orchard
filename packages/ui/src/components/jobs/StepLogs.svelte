<script lang="ts">
  import { RefreshCw } from 'lucide-svelte';
  import { focusable } from '../data/focusable';
  import IconButton from '../forms/IconButton.svelte';
  import { appear } from '../settings/motion.svelte';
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
        {#if running}<span class="live" transition:appear></span>{/if}
        Output
      </span>
      {#if truncated}<span class="note" transition:appear>Older output is cut off</span>{/if}
      {#if onrefresh}
        <IconButton size="sm" icon={RefreshCw} label="Refresh logs" {loading} onclick={onrefresh} />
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
    --shell-pad: var(--space-1);
    padding: var(--shell-pad);
    border-radius: calc(var(--radius-card) * var(--corner-scale));
    corner-shape: var(--corner);
    background: var(--bg-sunken);
  }
  .logs {
    overflow: clip;
    border-radius: calc((var(--radius-card) - var(--shell-pad)) * var(--corner-scale));
    corner-shape: var(--corner);
    background: var(--console-bg);
    box-shadow: inset 0 0 0 1px var(--console-edge);
  }
  .bar {
    display: flex;
    align-items: center;
    gap: var(--gap-control);
    min-height: var(--row-menu);
    padding: var(--space-1) var(--space-1) var(--space-1) var(--space-3);
    box-shadow: inset 0 -1px 0 var(--console-edge);
  }
  .label {
    display: inline-flex;
    align-items: center;
    gap: var(--gap-control-sm);
    margin-right: auto;
    color: var(--text-default);
    font-size: var(--text-footnote);
    line-height: var(--lh-footnote);
    font-weight: var(--weight-medium);
  }
  .live {
    width: 6px;
    height: 6px;
    border-radius: 50%;
    background: var(--job-live);
  }
  .note {
    color: var(--console-dim);
    font-size: var(--text-footnote);
    line-height: var(--lh-footnote);
  }
  .note:last-child {
    padding-right: var(--space-2);
  }
  .output:focus-visible {
    outline: var(--focus-ring-width) solid var(--focus-ring-color);
    outline-offset: calc(-1 * var(--focus-ring-width));
    border-radius: 0 0 calc((var(--radius-card) - var(--shell-pad)) * var(--corner-scale))
      calc((var(--radius-card) - var(--shell-pad)) * var(--corner-scale));
    corner-shape: var(--corner);
  }
  .output {
    max-height: 26rem;
    margin: 0;
    padding: var(--space-3);
    overflow-y: auto;
    color: var(--console-text);
    font-family: var(--font-mono);
    font-size: var(--text-footnote);
    line-height: var(--lh-body);
    white-space: pre-wrap;
    overflow-wrap: anywhere;
  }
  .empty {
    color: var(--console-faint);
  }
</style>
