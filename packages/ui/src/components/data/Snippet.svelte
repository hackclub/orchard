<script lang="ts">
  import CopyButton from './CopyButton.svelte';
  import { focusable } from './focusable';
  import type { SnippetProps } from './types';

  let {
    command,
    prompt = '$',
    label = 'Copy command',
    wrap = false,
    class: className = ''
  }: SnippetProps = $props();
</script>

<div class="snippet {className}" class:snippet--wrap={wrap}>
  <div class="scroll" role="region" aria-label="Command" {@attach wrap ? undefined : focusable}>
    <code class="command"
      >{#if prompt}<span class="prompt" aria-hidden="true">{prompt}</span>{/if}<span class="text"
        >{command}</span
      ></code
    >
  </div>
  <span class="copy"><CopyButton text={command} {label} /></span>
</div>

<style>
  .snippet {
    --snippet-r: var(--radius-control);
    --snippet-gap: 0.125rem;
    display: flex;
    align-items: flex-start;
    width: 100%;
    min-width: 0;
    padding: var(--snippet-gap) var(--snippet-gap) var(--snippet-gap) 0.75rem;
    border-radius: calc(var(--snippet-r) * var(--corner-scale));
    corner-shape: var(--corner);
    background: var(--console-bg);
    box-shadow: inset 0 0 0 1px var(--console-edge);
  }
  .scroll {
    flex: 1;
    min-width: 0;
    padding: 0.25rem 0;
    overflow-x: auto;
    mask-image: linear-gradient(to right, black calc(100% - 1.5rem), transparent);
    scrollbar-width: none;
  }
  .scroll:focus-visible {
    border-radius: calc(var(--radius-floor) * var(--corner-scale));
    corner-shape: var(--corner);
    outline: var(--focus-ring-width) solid var(--focus-ring-color);
    outline-offset: calc(var(--focus-ring-width) * -1);
    mask-image: none;
  }
  .command {
    display: flex;
    gap: 0.625rem;
    width: max-content;
    min-width: 100%;
    padding-right: 1.5rem;
    color: var(--console-text);
    font-family: var(--font-mono);
    font-size: var(--text-caption);
    font-variant-ligatures: none;
    line-height: 1.25rem;
    white-space: pre;
  }
  .snippet--wrap .scroll {
    mask-image: none;
  }
  .snippet--wrap .command {
    width: auto;
    padding-right: 0.5rem;
    white-space: pre-wrap;
    overflow-wrap: anywhere;
  }
  .prompt {
    color: var(--console-faint);
    user-select: none;
  }
  .text {
    min-width: 0;
  }
  .copy {
    position: relative;
    display: flex;
    flex-shrink: 0;
  }
</style>
