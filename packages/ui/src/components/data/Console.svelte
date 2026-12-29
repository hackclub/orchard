<script lang="ts">
  import LogSurface from './LogSurface.svelte';
  import SessionTabs from './SessionTabs.svelte';
  import type { ConsoleProps } from './types';

  let {
    tabs,
    value = $bindable('logs'),
    label = 'Console',
    expanded = $bindable(false),
    animating = $bindable(false),
    onexpand = undefined,
    onselect = undefined,
    onclose = undefined,
    actions = undefined,
    tools = undefined,
    notice = undefined,
    height = '100%',
    element = $bindable(null),
    style = '',
    class: className = '',
    children
  }: ConsoleProps = $props();
</script>

<LogSurface
  region
  noun="console"
  class="console {className}"
  bind:expanded
  bind:animating
  bind:element
  {label}
  {onexpand}
  {actions}
  {tools}
  {notice}
  {height}
  {style}
  {children}
>
  {#snippet lead()}<SessionTabs {label} items={tabs} bind:value {onselect} {onclose} />{/snippet}
</LogSurface>
