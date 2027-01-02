<script lang="ts">
  import { RefreshCw } from '@lucide/svelte';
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

<LogSurface
  label="Step output"
  noun="output"
  maxHeight={height ? undefined : '26rem'}
  {height}
  {actions}
  bind:expanded
>
  {#snippet lead()}
    <span class="title"
      >{#if running}<span class="live" transition:appear></span>{/if}Output</span
    >
  {/snippet}
  {#if children && text}
    <pre class="own">{@render children()}</pre>
  {:else}
    <LogView
      {lines}
      {filename}
      {formatTime}
      {formatText}
      label="Output"
      loading={text === null}
      cut={truncated ? 'Older output is cut off' : undefined}
      emptyTitle={running ? 'No output yet' : 'No output'}
    />
  {/if}
</LogSurface>

<style>
  .title {
    display: flex;
    align-items: center;
    gap: calc(var(--space-1) * 1.6);
    padding-left: var(--space-2);
    color: var(--text-muted);
    font-family: var(--font-mono);
    font-size: var(--text-micro);
    line-height: var(--lh-caption);
    letter-spacing: calc(var(--track-caps) * 2);
    text-transform: uppercase;
    font-feature-settings: var(--font-features-caps);
    --rond: var(--rond-caps);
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
