<script lang="ts">
  import CopyButton from './CopyButton.svelte';
  import { Edges } from './edges.svelte';
  import { focusable } from './focusable';
  import type { SnippetProps } from './types';

  let {
    command,
    prompt = '$',
    label = 'Copy command',
    wrap = false,
    class: className = ''
  }: SnippetProps = $props();

  const edges = new Edges();
</script>

<div class="snippet {className}" data-field class:snippet--wrap={wrap}>
  <div
    class="scroll"
    class:scroll--more={edges.right}
    role="region"
    aria-label="Command"
    {@attach wrap ? undefined : focusable}
    {@attach edges.watch}
  >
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
    --snippet-gap: 2px;
    --radius-control-sm: calc(var(--snippet-r) - var(--snippet-gap));
    display: flex;
    align-items: flex-start;
    width: 100%;
    min-width: 0;
    padding: var(--snippet-gap) var(--snippet-gap) var(--snippet-gap) var(--space-3);
    border-radius: calc(var(--snippet-r) * var(--corner-scale));
    corner-shape: var(--corner);
    background: var(--console-bg);
    box-shadow: inset 0 0 0 1px var(--console-edge);
  }
  .scroll {
    flex: 1;
    min-width: 0;
    padding: var(--space-1) 0;
    overflow-x: auto;
    scrollbar-width: none;
  }
  .scroll--more {
    mask-image: linear-gradient(to right, black calc(100% - 1.5rem), transparent);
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
    gap: var(--gap-related);
    width: max-content;
    min-width: 100%;
    padding-right: var(--space-6);
    color: var(--console-text);
    font-family: var(--font-mono);
    font-size: var(--code-size);
    font-variant-ligatures: none;
    line-height: 1.25rem;
    white-space: pre;
  }
  .snippet--wrap .scroll {
    mask-image: none;
  }
  .snippet--wrap .command {
    width: auto;
    padding-right: var(--space-2);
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
