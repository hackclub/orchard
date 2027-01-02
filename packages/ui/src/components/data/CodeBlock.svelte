<script lang="ts">
  import Icon from '../icons/Icon.svelte';
  import { WrapText } from '@lucide/svelte';
  import { resize } from '../../motion/index';
  import CopyButton from './CopyButton.svelte';
  import { parseDiff, tokenizeDiff, type DiffKind } from './diff';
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

  const changes = $derived(diff ? parseDiff(code) : null);
  const lines = $derived(
    changes ? tokenizeDiff(changes, syntax ?? null) : tokenize(code, syntax ?? null)
  );
  const last = $derived(
    changes ? changes.reduce((most, { number }) => Math.max(most, number ?? 0), 1) : lines.length
  );
  const marked = $derived(new Set(highlight));
  const heading = $derived(title ?? language);
  const lead = $derived(
    [lineNumbers && `${String(last).length}ch + 1.25rem`, changes && '1ch + var(--space-3)']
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
      <span class="name" class:name--mono={!!title} {@attach tip(() => heading)}>{heading}</span>
      {#if title && language}<span class="language">{language}</span>{/if}
      <span class="actions">{@render actions()}</span>
    </figcaption>
  {:else if copyable || wrapToggle}
    <span class="actions actions--float toolbar">{@render actions()}</span>
  {/if}
  <div class="view" {@attach wrapToggle && !fill ? resize() : undefined}>
    <div
      class="scroll"
      style:max-height={maxHeight}
      role="region"
      aria-label={label ?? heading ?? 'Code'}
      {@attach focusable}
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
  </div>
</svelte:element>

<style>
  .code {
    --code-start: 0.875rem;
    --code-end: 0.25rem;
    --code-outer: var(--radius-inner, var(--radius-data));
    --code-r: calc(var(--code-outer) * var(--corner-scale));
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
    --code-r: calc(var(--radius-data) * var(--corner-scale));
  }
  .code::after {
    position: absolute;
    inset: 0;
    z-index: 3;
    border-radius: inherit;
    corner-shape: inherit;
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
    height: 2.25rem;
    padding: 0 var(--code-end) 0 var(--code-start);
    box-shadow: inset 0 -1px 0 var(--console-edge);
  }
  .name {
    display: block;
    min-width: 0;
    margin-block: -0.3em;
    padding-block: 0.3em;
    overflow-x: clip;
    color: var(--text-muted);
    font-size: var(--text-caption);
    font-weight: var(--weight-medium);
    line-height: var(--lh-caption);
    text-overflow: ellipsis;
    white-space: nowrap;
    text-box: trim-both cap alphabetic;
  }
  .name--mono {
    --rond: var(--rond-ident);
    color: var(--text-default);
    font-feature-settings: var(--font-features-ident);
    font-weight: var(--weight-regular);
  }
  .language {
    display: block;
    flex-shrink: 0;
    color: var(--text-faint);
    font-size: var(--text-caption);
    line-height: var(--lh-caption);
    text-box: trim-both cap alphabetic;
  }
  .actions {
    position: relative;
    display: flex;
    flex-shrink: 0;
    gap: var(--space-1);
    margin-left: auto;
  }
  .actions--float {
    position: absolute;
    top: var(--code-end);
    right: var(--code-end);
    z-index: 2;
    border-radius: calc(var(--radius-sm) * var(--corner-scale));
    corner-shape: var(--corner);
    background: var(--console-bg);
  }
  @media (hover: hover) and (pointer: fine) {
    .actions--float {
      opacity: 0;
      transition: opacity var(--dur-fast) ease;
    }
    .code:hover .actions--float,
    .actions--float:focus-within {
      opacity: 1;
    }
  }
  .view {
    position: relative;
    min-width: 0;
    border-radius: 0 0 var(--code-r) var(--code-r);
    corner-shape: var(--corner);
    font-family: var(--font-mono);
    font-size: var(--text-caption);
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
      1rem + var(--code-end) + var(--code-tools) * (var(--control-sm) + var(--space-1))
    );
  }
  .pre {
    width: max-content;
    min-width: 100%;
    margin: 0;
    padding: 0.75rem 0;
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
    --row: color-mix(in oklab, var(--accent-7) 10%, transparent);
  }
  .line--added {
    --row: var(--tint-added);
  }
  .line--removed {
    --row: var(--tint-removed);
  }
  .line--meta {
    --row: var(--console-quiet);
    color: var(--console-dim);
  }
  .lead {
    display: flex;
    flex-shrink: 0;
    box-sizing: border-box;
    width: calc(var(--code-start) + var(--code-lead));
    padding-left: var(--code-start);
    background: linear-gradient(var(--row), var(--row)) var(--console-bg);
    user-select: none;
  }
  .number {
    flex-shrink: 0;
    width: var(--code-digits);
    margin-right: 1.25rem;
    color: var(--text-faint);
    font-variant-numeric: tabular-nums;
    text-align: right;
  }
  .sign {
    width: 1ch;
    color: var(--text-faint);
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
    color: var(--accent-9);
  }
  .source {
    flex: 1;
    padding-right: 1rem;
    white-space: pre;
  }
  .line > .source:first-child {
    padding-left: var(--code-start);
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
    font-style: italic;
  }
  .tk--punct {
    color: var(--syntax-punct);
  }
</style>
