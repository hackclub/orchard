<script lang="ts">
  import { RefreshCw } from 'lucide-svelte';
  import { parseLogs } from '../data/log';
  import LogSurface from '../data/LogSurface.svelte';
  import LogView from '../data/LogView.svelte';
  import type { LogAction } from '../data/types';
  import { appear } from '../settings/motion.svelte';
  import type { StepLogsProps } from './types';

  let {
    text,
    running = false,
    truncated = false,
    loading = false,
    onrefresh = undefined,
    height = undefined,
    filename = 'output',
    formatTime = undefined,
    formatText = undefined,
    expanded = $bindable(false),
    children = undefined
  }: StepLogsProps = $props();

  const lines = $derived(text?.trim() ? parseLogs(text.trimEnd(), { blank: true }) : []);
  const actions = $derived<LogAction[]>(
    onrefresh
      ? [
          {
            id: 'refresh',
            icon: RefreshCw,
            label: 'Refresh logs',
            loading,
            onclick: onrefresh
          }
        ]
      : []
  );
</script>

<div class="shell">
  <div class="logs">
    <div class="bar toolbar">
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
  .title {
    display: flex;
    align-items: center;
    gap: var(--gap-control-sm);
    padding-left: var(--space-2);
    color: var(--text-default);
    font-size: var(--text-callout);
    font-weight: var(--weight-medium);
    line-height: var(--lh-callout);
    white-space: nowrap;
  }
  .live {
    width: 6px;
    height: 6px;
    border-radius: 50%;
    background: var(--job-live);
  }
  .own {
    margin: 0;
    padding: 0 var(--space-1);
    overflow-y: auto;
    font-family: var(--font-mono);
    font-size: var(--code-size);
    line-height: var(--code-line);
    white-space: pre-wrap;
    overflow-wrap: anywhere;
  }
</style>
