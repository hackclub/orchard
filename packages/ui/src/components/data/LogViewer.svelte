<script lang="ts">
  import { logHost } from './log-host.svelte';
  import LogSurface from './LogSurface.svelte';
  import LogView from './LogView.svelte';
  import type { LogViewerProps } from './types';

  let {
    label = 'Logs',
    height = '24rem',
    toolbar = true,
    framed = true,
    wrap = $bindable(true),
    following = $bindable(true),
    filters = $bindable({}),
    expanded = $bindable(false),
    expandable = true,
    notice = undefined,
    class: className = '',
    ...rest
  }: LogViewerProps = $props();

  const hosted = !!logHost();
</script>

{#snippet view(own: string, pill?: LogViewerProps['notice'])}
  <LogView
    {...rest}
    {label}
    {toolbar}
    notice={pill}
    class={own}
    bind:wrap
    bind:following
    bind:filters
  />
{/snippet}

{#if hosted}
  {@render view(className, notice)}
{:else}
  <LogSurface
    {label}
    {height}
    {toolbar}
    {framed}
    {expandable}
    {notice}
    maxHeight="100dvh"
    class={className}
    bind:expanded
  >
    {@render view('')}
  </LogSurface>
{/if}
