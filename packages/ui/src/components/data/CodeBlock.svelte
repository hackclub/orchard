<script lang="ts">
  import Icon from '../icons/Icon.svelte';
  import { WrapText } from '@lucide/svelte';
  import { resize } from '../../motion/index';
  import { codeIcon } from './code-icon';
  import CopyButton from './CopyButton.svelte';
  import { parseDiff, tokenizeDiff, type DiffKind } from './diff';
  import EdgeFade from './EdgeFade.svelte';
  import { Edges } from './edges.svelte';
  import { focusable } from './focusable';
  import { tokenize } from './syntax';
  import ToggleButton from './ToggleButton.svelte';
  import type { CodeBlockProps } from './types';
  import { tip } from '../overlays/tip.svelte';

  let {
    code,
    title = undefined,
    language = undefined,
    syntax = undefined,
    lineNumbers = false,
    highlight = [],
    diff = false,
    wrap = $bindable(false),
    wrapToggle = false,
    copyable = true,
    label = undefined,
    maxHeight = undefined,
    fill = false,
    class: className = ''
  }: CodeBlockProps = $props();

  const SIGNS: Record<DiffKind, string> = { added: '+', removed: '\u2212', same: '', meta: '' };
  const SPOKEN: Partial<Record<DiffKind, string>> = { added: 'Added: ', removed: 'Removed: ' };

  const edges = new Edges();
  const changes = $derived(diff ? parseDiff(code) : null);
  const lines = $derived(
    changes ? tokenizeDiff(changes, syntax ?? null) : tokenize(code, syntax ?? null)
  );
  const last = $derived(
    changes ? changes.reduce((most, { number }) => Math.max(most, number ?? 0), 1) : lines.length
  );
  const marked = $derived(new Set(highlight));
  const heading = $derived(title ?? language);
  const Mark = $derived(codeIcon(title, syntax, diff));
  const lead = $derived(
    [lineNumbers && `${String(last).length}ch + var(--space-4)`, changes && '1ch + var(--space-3)']
      .filter(Boolean)
      .join(' + ')
  );
</script>

{#snippet actions()}
  {#if wrapToggle}
    <ToggleButton
      icon={WrapText}
      label="Wrap lines"
      pressed={wrap}
      onclick={() => (wrap = !wrap)}
    />
  {/if}
  {#if copyable}<CopyButton text={code} label="Copy code" />{/if}
{/snippet}

<svelte:element
  this={heading ? 'figure' : 'div'}
  class="code {className}"
  data-surface={!heading && lines.length === 1 ? 'strip' : 'card'}
  class:code--line={!heading && lines.length === 1}
  class:code--fill={fill}
  class:code--wrap={wrap}
  style:--code-lead={lead ? `calc(${lead})` : '0px'}
  style:--code-tools={Number(copyable) + Number(wrapToggle)}
  style:--code-digits="{String(last).length}ch"
>
  {#if heading}
    <figcaption class="head toolbar">
      {#if title}<span class="icon"><Icon icon={Mark} text="footnote" /></span>{/if}
      <span class="name" {@attach tip(() => heading)}>{heading}</span>
      {#if title && language}<span class="language">{language}</span>{/if}
      <span class="actions">{@render actions()}</span>
    </figcaption>
  {:else if copyable || wrapToggle}
    <span class="actions actions--float toolbar"
      ><span class="veil" data-edge-fade="right" aria-hidden="true"></span>{@render actions()}</span
    >
  {/if}
  <div class="view" {@attach wrapToggle && !fill ? resize() : undefined}>
    <div
      class="scroll"
      style:max-height={maxHeight}
      role="region"
      aria-label={label ?? heading ?? 'Code'}
      {@attach focusable}
      {@attach edges.watch}
    >
      <pre class="pre"><code class="lines"
          >{#each lines as line, i (i)}{@const change = changes?.[i]}{@const number = change
              ? change.number
              : i + 1}<span
              class="line {change ? `line--${change.kind}` : ''}"
              class:line--marked={number !== null &&
                change?.kind !== 'removed' &&
                marked.has(number)}
              >{#if lead}<span class="lead" aria-hidden="true"
                  >{#if lineNumbers}<span class="number" data-text={number ?? ''}
                    ></span>{/if}{#if change}<span class="sign" data-text={SIGNS[change.kind]}
                    ></span>{/if}</span
                >{/if}<span class="source"
                >{#if change && SPOKEN[change.kind]}<span
                    class="spoken"
                    data-text={SPOKEN[change.kind]}
                  ></span>{/if}{#if change?.kind === 'meta'}{change.text}{:else}{#each line as token, t (t)}{#if token.kind}<span
                        class="tk--{token.kind}">{token.text}</span
                      >{:else}{token.text}{/if}{:else}{' '}{/each}{/if}</span
              ></span
            >{/each}</code
        ></pre>
    </div>
    <EdgeFade
      {edges}
      vertical
      left={lead ? 'calc(var(--card-pad) + var(--code-lead))' : undefined}
    />
  </div>
</svelte:element>

<style>
  .code {
    --code-gap: var(--space-1);
    --code-end: calc(var(--inset-card) - 0.375rem);
    --code-outer: var(--radius-inner, var(--radius-card));
    --code-r: calc(var(--code-outer) * var(--corner-scale));
    --radius-control-sm: max(var(--radius-floor), var(--code-outer) - var(--code-gap));
    position: relative;
    width: 100%;
    min-width: 0;
    margin: 0;
    overflow: clip;
    border-radius: var(--code-r);
    corner-shape: var(--corner);
    background: var(--console-bg);
  }
  .code--line {
    --code-r: calc(var(--radius-panel) * var(--corner-scale));
    --code-end: calc(var(--inset-panel) - 0.375rem);
  }
  .code::after {
    position: absolute;
    inset: 0;
    z-index: 3;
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
  .code--fill .view {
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
    gap: var(--space-2);
    box-sizing: border-box;
    height: calc(var(--control-sm) + var(--code-gap) * 2);
    padding: 0 var(--code-end) 0 var(--card-pad);
    background: var(--console-quiet);
    font-size: var(--text-callout);
    line-height: var(--lh-callout);
  }
  .icon {
    display: flex;
    flex-shrink: 0;
    margin-inline: -1px calc(var(--space-1) * -0.5);
    color: var(--text-muted);
  }
  .name {
    min-width: 0;
    overflow-x: clip;
    color: var(--text-default);
    font-weight: var(--weight-medium);
    text-overflow: ellipsis;
    white-space: nowrap;
  }
  .language {
    flex-shrink: 0;
    color: var(--text-muted);
  }
  .actions {
    position: relative;
    display: flex;
    flex-shrink: 0;
    gap: var(--space-1);
    margin-left: auto;
  }
  .actions--float {
    --radius-control-sm: max(var(--radius-floor), var(--code-outer) - var(--space-2));
    position: absolute;
    top: var(--space-2);
    right: var(--code-end);
    z-index: 2;
  }
  .veil {
    position: absolute;
    inset: 0 calc(var(--space-2) * -1) 0 calc(var(--space-3) * -1);
    z-index: -1;
    background: linear-gradient(to right, transparent, var(--console-bg) var(--space-3));
    pointer-events: none;
  }
  .view {
    position: relative;
    min-width: 0;
    border-radius: 0 0 var(--code-r) var(--code-r);
    corner-shape: var(--corner);
    font-family: var(--font-mono);
    font-size: var(--code-size);
    font-weight: var(--weight-regular);
    font-variant-ligatures: none;
    line-height: var(--code-line);
  }
  .scroll {
    overflow: auto;
    overscroll-behavior-x: contain;
    border-radius: inherit;
    corner-shape: inherit;
    --scroll-thumb: color-mix(in oklab, var(--console-strong) 22%, transparent);
  }
  .scroll:focus-visible,
  .view:has(.scroll:focus-visible)::after {
    outline: var(--focus-ring-width) solid var(--focus-ring-color);
    outline-offset: calc(var(--focus-ring-width) * -1);
  }
  .view:has(.scroll:focus-visible)::after {
    position: absolute;
    inset: 0;
    z-index: 3;
    border-radius: inherit;
    corner-shape: inherit;
    content: '';
    pointer-events: none;
  }
  .view:first-child,
  .actions--float + .view {
    border-radius: var(--code-r);
  }
  .actions--float + .view .source {
    padding-right: calc(
      var(--code-end) + var(--space-2) + var(--code-tools) * (var(--control-sm) + var(--space-1))
    );
  }
  .pre {
    width: max-content;
    min-width: 100%;
    margin: 0;
    padding: var(--space-3) 0;
    color: var(--console-text);
    font: inherit;
    font-variant-ligatures: inherit;
    tab-size: 2;
  }
  .lines {
    display: grid;
    font: inherit;
  }
  .code--wrap .pre {
    width: auto;
  }
  .line {
    --row: transparent;
    display: flex;
    min-width: 0;
    background: var(--row);
  }
  .line--marked {
    --row: var(--tint-marked);
    --row-edge: var(--status-info-solid);
  }
  .line--added {
    --row: var(--tint-added);
    --row-edge: var(--status-success-solid);
  }
  .line--removed {
    --row: var(--tint-removed);
    --row-edge: var(--status-error-solid);
  }
  .line--meta {
    --row: var(--console-quiet);
    color: var(--console-dim);
  }
  .line,
  .lead {
    box-shadow: inset 2px 0 0 var(--row-edge, transparent);
  }
  .lead {
    position: sticky;
    left: 0;
    display: flex;
    flex-shrink: 0;
    box-sizing: border-box;
    width: calc(var(--card-pad) + var(--code-lead));
    padding-left: var(--card-pad);
    background: linear-gradient(var(--row), var(--row)) var(--console-bg);
    user-select: none;
  }
  .number {
    flex-shrink: 0;
    width: var(--code-digits);
    margin-right: var(--space-4);
    color: var(--console-dim);
    font-variant-numeric: tabular-nums;
    text-align: right;
  }
  .sign {
    width: 1ch;
    color: var(--console-dim);
  }
  .line--added .sign {
    color: var(--status-success);
  }
  .line--removed .sign {
    color: var(--status-error);
  }
  .number::before,
  .sign::before,
  .spoken::before {
    content: attr(data-text);
  }
  .spoken {
    position: absolute;
    width: 1px;
    height: 1px;
    overflow: hidden;
    clip-path: inset(50%);
    user-select: none;
  }
  .line--marked .number {
    color: var(--console-text);
  }
  .source {
    flex: 1;
    padding-right: var(--card-pad);
    white-space: pre;
  }
  .line > .source:first-child {
    padding-left: var(--card-pad);
  }
  .code--wrap .source {
    min-width: 0;
    white-space: pre-wrap;
    overflow-wrap: anywhere;
  }
  .tk--keyword {
    color: var(--syntax-keyword);
    font-weight: var(--weight-code);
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
    font-weight: var(--weight-code);
  }
  .tk--comment {
    color: var(--syntax-comment);
    font-style: italic;
  }
  .tk--punct {
    color: var(--syntax-punct);
  }
</style>
