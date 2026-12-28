<script lang="ts">
  import CopyButton from './CopyButton.svelte';
  import { focusable } from './focusable';
  import { tokenize } from './syntax';
  import type { CodeBlockProps } from './types';
  import { tip } from '../overlays/tip.svelte';

  let {
    code,
    title = undefined,
    language = undefined,
    syntax = undefined,
    lineNumbers = false,
    highlight = [],
    wrap = false,
    maxHeight = undefined,
    fill = false,
    class: className = ''
  }: CodeBlockProps = $props();

  const lines = $derived(tokenize(code, syntax ?? null));
  const marked = $derived(new Set(highlight));
  const heading = $derived(title ?? language);
</script>

<figure class="code {className}" class:code--fill={fill} class:code--wrap={wrap}>
  {#if heading}
    <figcaption class="head">
      <span class="name" {@attach tip(() => heading)}>{heading}</span>
      {#if title && language}<span class="language">{language}</span>{/if}
      <span class="copy"><CopyButton text={code} label="Copy code" /></span>
    </figcaption>
  {:else}
    <span class="copy copy--float"><CopyButton text={code} label="Copy code" /></span>
  {/if}
  <div
    class="scroll"
    style:max-height={maxHeight}
    role="region"
    aria-label={heading ?? 'Code'}
    {@attach focusable}
  >
    <pre class="pre" style:--gutter="{String(lines.length).length}ch"><code class="lines"
        >{#each lines as line, i (i)}<span class="line" class:line--marked={marked.has(i + 1)}
            >{#if lineNumbers}<span class="number" aria-hidden="true">{i + 1}</span>{/if}<span
              class="source"
              >{#each line as token, t (t)}{#if token.kind}<span class="tk--{token.kind}"
                    >{token.text}</span
                  >{:else}{token.text}{/if}{:else}{' '}{/each}</span
            ></span
          >{/each}</code
      ></pre>
  </div>
</figure>

<style>
  .code {
    --code-gap: 0.375rem;
    --code-r: calc(var(--radius-card) * var(--corner-scale));
    --radius-control-sm: calc(var(--radius-card) - var(--code-gap));
    position: relative;
    width: 100%;
    min-width: 0;
    margin: 0;
    overflow: clip;
    border-radius: var(--code-r);
    corner-shape: var(--corner);
    background: var(--console-bg);
  }
  .code::after {
    position: absolute;
    inset: 0;
    z-index: 2;
    border-radius: inherit;
    corner-shape: inherit;
    box-shadow: inset 0 0 0 1px var(--console-edge);
    content: '';
    pointer-events: none;
  }
  .code--fill {
    display: flex;
    flex: 1;
    flex-direction: column;
    min-height: 0;
  }
  .code--fill .scroll {
    flex: 1;
    min-height: 0;
  }
  .head {
    display: flex;
    align-items: center;
    gap: var(--gap-related);
    height: calc(var(--control-sm) + var(--code-gap) * 2);
    padding: 0 var(--code-gap) 0 var(--card-pad);
    box-sizing: content-box;
    border-bottom: 1px solid var(--console-edge);
    font-size: var(--text-callout);
    line-height: var(--lh-callout);
  }
  .name {
    min-width: 0;
    overflow-x: clip;
    color: var(--text-default);
    text-overflow: ellipsis;
    white-space: nowrap;
  }
  .language {
    flex-shrink: 0;
    color: var(--text-muted);
    font-size: var(--text-caption);
  }
  .copy {
    position: relative;
    display: flex;
    flex-shrink: 0;
    margin-left: auto;
  }
  .copy--float {
    position: absolute;
    top: var(--code-gap);
    right: var(--code-gap);
    z-index: 1;
    border-radius: calc(var(--radius-control-sm) * var(--corner-scale));
    corner-shape: var(--corner);
    background: var(--console-bg);
  }
  @media (hover: hover) {
    .copy--float {
      opacity: 0;
      transition: opacity var(--fade-color) var(--curve-out);
    }
    .code:hover .copy--float,
    .copy--float:has(:global(:focus-visible)) {
      opacity: 1;
    }
  }
  .scroll {
    overflow: auto;
    overscroll-behavior: contain;
    --scroll-thumb: color-mix(in oklab, var(--console-strong) 22%, transparent);
  }
  .scroll:focus-visible {
    border-radius: 0 0 var(--code-r) var(--code-r);
    corner-shape: var(--corner);
    outline: var(--focus-ring-width) solid var(--focus-ring-color);
    outline-offset: calc(var(--focus-ring-width) * -1);
  }
  .copy--float + .scroll:focus-visible {
    border-radius: var(--code-r);
  }
  .copy--float + .scroll .pre {
    padding-right: 1.75rem;
  }
  .pre {
    margin: 0;
    padding: var(--space-3) 0;
    color: var(--console-text);
    font-family: var(--font-mono);
    font-size: var(--text-caption);
    font-variant-ligatures: none;
    line-height: 1.25rem;
    tab-size: 2;
  }
  .lines {
    display: grid;
    min-width: max-content;
    font: inherit;
  }
  .code--wrap .lines {
    min-width: 0;
  }
  .line {
    display: flex;
    padding: 0 var(--card-pad);
    transition: background-color var(--fade-color) var(--curve-out);
  }
  .line--marked {
    background: var(--console-hover);
    box-shadow: inset 2px 0 0 var(--console-strong);
  }
  .number {
    flex-shrink: 0;
    width: var(--gutter);
    margin-right: var(--space-4);
    color: var(--console-faint);
    text-align: right;
    user-select: none;
  }
  .line--marked .number {
    color: var(--console-text);
  }
  .source {
    white-space: pre;
  }
  .code--wrap .source {
    min-width: 0;
    white-space: pre-wrap;
    overflow-wrap: anywhere;
  }
  .tk--keyword {
    color: var(--syntax-keyword);
  }
  .tk--string {
    color: var(--syntax-string);
  }
  .tk--number {
    color: var(--syntax-number);
  }
  .tk--literal {
    color: var(--syntax-literal);
  }
  .tk--key {
    color: var(--syntax-key);
  }
  .tk--tag {
    color: var(--syntax-tag);
  }
  .tk--heading {
    color: var(--syntax-heading);
    font-weight: var(--weight-medium);
  }
  .tk--comment {
    color: var(--syntax-comment);
  }
  .tk--punct {
    color: var(--syntax-punct);
  }
</style>
