<script lang="ts">
  import { Maximize2, Minimize2 } from 'lucide-svelte';
  import IconButton from '../forms/IconButton.svelte';
  import SessionTabs from './SessionTabs.svelte';
  import type { ConsoleProps } from './types';

  let {
    tabs,
    value = $bindable('logs'),
    label = 'Console',
    expanded = $bindable(false),
    onexpand = undefined,
    onselect = undefined,
    onclose = undefined,
    tools = undefined,
    notice = undefined,
    height = '100%',
    element = $bindable(null),
    style = '',
    class: className = '',
    children
  }: ConsoleProps = $props();

  function toggle() {
    if (onexpand) onexpand();
    else expanded = !expanded;
  }

  function keydown(event: KeyboardEvent) {
    if (!expanded || onexpand || event.key !== 'Escape' || event.defaultPrevented) return;
    const target = event.target as HTMLElement;
    if (target === document.body || element?.contains(target.closest('.bar, [role="log"]')))
      expanded = false;
  }
</script>

<svelte:window onkeydown={keydown} />

<section
  bind:this={element}
  class="console {className}"
  class:console--full={expanded}
  aria-label={label}
  style:height={expanded ? undefined : height}
  {style}
>
  <div class="bar" class:bar--tools={tools}>
    <SessionTabs {label} items={tabs} bind:value {onselect} {onclose} />
    <div class="tools">
      {@render tools?.()}
      <IconButton
        icon={expanded ? Minimize2 : Maximize2}
        variant="ghost"
        size="sm"
        label={expanded ? 'Collapse console' : 'Expand console'}
        onclick={toggle}
      />
    </div>
  </div>
  <div class="stage">
    {@render children()}
    {#if notice}<div class="notice" role="status">{@render notice()}</div>{/if}
  </div>
</section>

<style>
  .console {
    position: relative;
    display: flex;
    flex-direction: column;
    width: 100%;
    min-width: 0;
    min-height: 0;
    border: 1px solid var(--console-edge);
    border-radius: calc(var(--radius-widget) * var(--corner-scale));
    corner-shape: var(--corner);
    background: var(--console-bg);
    color: var(--console-text);
    overflow: clip;
    container: console / inline-size;
  }
  .console--full {
    position: fixed;
    inset: 0;
    z-index: var(--z-modal);
    border: none;
    border-radius: 0;
  }
  .bar {
    display: flex;
    align-items: center;
    justify-content: space-between;
    gap: 0.75rem;
    min-height: 2.75rem;
    padding: 0.5rem;
    border-bottom: 1px solid var(--console-edge);
  }
  .tools {
    display: flex;
    flex-shrink: 0;
    align-items: center;
    gap: 0.25rem;
  }
  .tools > :global(*) {
    flex-shrink: 0;
  }
  .stage {
    position: relative;
    display: flex;
    flex: 1;
    flex-direction: column;
    min-height: 0;
    padding: 0.75rem;
    overflow: hidden;
  }
  .notice {
    position: absolute;
    bottom: 1.5rem;
    left: 50%;
    display: inline-flex;
    align-items: center;
    gap: 0.5rem;
    max-width: calc(100% - 3rem);
    padding: 0.25rem 0.25rem 0.25rem 0.875rem;
    border-radius: calc(var(--radius-control-lg) * var(--corner-scale));
    corner-shape: var(--corner);
    background: var(--bg-surface);
    box-shadow:
      inset 0 0 0 0.5px var(--border-strong),
      var(--shadow-raised);
    color: var(--text-default);
    font-size: var(--text-footnote);
    font-weight: var(--weight-medium);
    white-space: nowrap;
    translate: -50% 0;
  }
  @container console (width < 26rem) {
    .bar--tools {
      flex-wrap: wrap;
    }
    .bar--tools .tools {
      flex: 1 0 100%;
      min-width: 0;
    }
    .bar--tools .tools > :global(:first-child) {
      flex: 0 1 auto;
      min-width: 0;
      margin-right: auto;
    }
  }
  @media (max-width: 640px) {
    .bar--tools {
      flex-wrap: wrap;
    }
    .bar--tools .tools {
      flex: 1 0 100%;
      min-width: 0;
    }
    .bar--tools .tools > :global(:first-child) {
      flex: 0 1 auto;
      min-width: 0;
      margin-right: auto;
    }
  }
</style>
