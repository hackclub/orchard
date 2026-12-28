<script lang="ts">
  import { tokenize } from '../data/syntax';
  import type { CodeEditorProps } from './types';

  const HIGHLIGHT_LIMIT = 200_000;

  let {
    value = $bindable(''),
    element = $bindable(null),
    syntax = null,
    label,
    readonly = false,
    error = false,
    minHeight = '16rem',
    onsave = undefined,
    class: className = ''
  }: CodeEditorProps = $props();

  let scrollTop = $state(0);
  let scrollLeft = $state(0);
  let escaped = false;

  const lines = $derived(tokenize(value, value.length <= HIGHLIGHT_LIMIT ? syntax : null));
  const numbers = $derived(
    Array.from({ length: Math.max(1, value.split('\n').length) }, (_, i) => i + 1).join('\n')
  );
  const gutter = $derived(String(lines.length).length);
  const indent = $derived(/^\t/m.test(value) ? '\t' : '  ');

  function insert(text: string) {
    if (!element) return;
    element.focus();
    if (!document.execCommand('insertText', false, text)) {
      const { selectionStart: a, selectionEnd: b } = element;
      value = value.slice(0, a) + text + value.slice(b);
      const at = a + text.length;
      queueMicrotask(() => element?.setSelectionRange(at, at));
    }
  }

  function onkeydown(e: KeyboardEvent) {
    if ((e.metaKey || e.ctrlKey) && e.key.toLowerCase() === 's') {
      e.preventDefault();
      onsave?.();
      return;
    }
    if (e.key === 'Escape') {
      escaped = true;
      return;
    }
    if (e.key === 'Tab' && !e.shiftKey && !e.metaKey && !e.ctrlKey && !e.altKey && !escaped) {
      if (readonly) return;
      e.preventDefault();
      insert(indent);
    }
    escaped = false;
  }
</script>

<div
  class="editor {className}"
  data-field
  class:editor--error={error}
  style:--gutter="{gutter}ch"
  style:min-height={minHeight}
>
  <pre
    class="numbers"
    aria-hidden="true"
    style:transform="translateY({-scrollTop}px)">{numbers}</pre>
  <div class="stage">
    <pre
      class="paint"
      aria-hidden="true"
      style:transform="translate({-scrollLeft}px, {-scrollTop}px)"><code
        >{#each lines as line, i (i)}{#each line as token, t (t)}{#if token.kind}<span
                class="tk tk--{token.kind}">{token.text}</span
              >{:else}{token.text}{/if}{/each}{'\n'}{/each}</code
      ></pre>
    <textarea
      bind:this={element}
      bind:value
      class="input"
      aria-label={label}
      {readonly}
      aria-invalid={error || undefined}
      spellcheck="false"
      autocapitalize="off"
      autocomplete="off"
      wrap="off"
      {onkeydown}
      onscroll={(e) => {
        scrollTop = e.currentTarget.scrollTop;
        scrollLeft = e.currentTarget.scrollLeft;
      }}></textarea>
  </div>
</div>

<style>
  .editor {
    --pad-y: var(--space-3);
    position: relative;
    display: flex;
    min-width: 0;
    overflow: clip;
    border-radius: calc(var(--radius-control-lg) * var(--corner-scale));
    corner-shape: var(--corner);
    background: var(--console-bg);
    box-shadow: inset 0 0 0 1px var(--console-edge);
    font-family: var(--font-mono);
    font-size: var(--text-footnote);
    line-height: var(--lh-body);
    transition: box-shadow var(--fade-color) var(--curve-out);
  }
  .editor:has(.input:focus-visible) {
    outline: var(--focus-ring-width) solid var(--focus-ring-color);
    outline-offset: var(--focus-ring-offset);
    box-shadow: inset 0 0 0 1px var(--border-strong);
  }
  .editor--error,
  .editor:has(.input[aria-invalid='true']) {
    box-shadow: inset 0 0 0 1px var(--status-error);
  }
  .editor--error:has(.input:focus-visible),
  .editor:has(.input[aria-invalid='true']:focus-visible) {
    box-shadow: inset 0 0 0 1px var(--status-error);
  }
  .numbers {
    flex-shrink: 0;
    box-sizing: content-box;
    width: var(--gutter);
    margin: 0;
    padding: var(--pad-y) var(--space-4) var(--pad-y) var(--space-3);
    color: var(--text-faint);
    font: inherit;
    font-variation-settings: 'ROND' var(--rond);
    text-align: right;
    font-variant-numeric: tabular-nums;
    --rond: var(--rond-data);
    user-select: none;
    pointer-events: none;
  }
  .stage {
    position: relative;
    flex: 1;
    min-width: 0;
    overflow: clip;
  }
  .paint,
  .input {
    margin: 0;
    padding: var(--pad-y) var(--space-4) var(--pad-y) 0;
    font: inherit;
    font-variation-settings: 'ROND' var(--rond);
    tab-size: 2;
    white-space: pre;
    letter-spacing: normal;
  }
  .paint {
    position: absolute;
    top: 0;
    left: 0;
    min-width: 100%;
    color: var(--console-text);
    pointer-events: none;
  }
  .input {
    position: absolute;
    inset: 0;
    width: 100%;
    height: 100%;
    border: none;
    background: transparent;
    color: transparent;
    caret-color: var(--console-text);
    resize: none;
    overflow: auto;
    overscroll-behavior: contain;
  }
  .input:focus {
    outline: var(--focus-ring-width) solid transparent;
  }
  .input::selection {
    background: color-mix(in oklab, var(--accent-7) 28%, transparent);
    color: transparent;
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
