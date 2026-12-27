<script lang="ts">
  import { X } from 'lucide-svelte';
  import type { TagInputProps } from './types';

  let {
    values = $bindable([]),
    error = $bindable(null),
    id = undefined,
    label,
    placeholder = '',
    disabled = false,
    spaces = false,
    normalize = (v: string) => v.trim(),
    validate = () => null,
    onchange = undefined
  }: TagInputProps = $props();

  const separator = $derived(spaces ? /[\n\t,]+/ : /[\s,]+/);
  let draft = $state('');
  let input = $state<HTMLInputElement | null>(null);

  function set(next: string[]) {
    values = next;
    onchange?.(next);
  }

  function commit(text: string): boolean {
    const parts = text.split(separator).map(normalize).filter(Boolean);
    if (parts.length === 0) {
      draft = '';
      error = null;
      return true;
    }
    const bad = parts.map((p) => validate(p)).find((p) => p !== null) ?? null;
    if (bad) {
      error = bad;
      draft = text.trim();
      return false;
    }
    const next = [...values];
    for (const p of parts) if (!next.includes(p)) next.push(p);
    if (next.length !== values.length) set(next);
    draft = '';
    error = null;
    return true;
  }

  function remove(value: string) {
    set(values.filter((v) => v !== value));
    input?.focus();
  }

  function onkeydown(e: KeyboardEvent) {
    if (e.isComposing) return;
    if (e.key === 'Enter' || e.key === ',' || (e.key === ' ' && !spaces && draft.trim())) {
      e.preventDefault();
      commit(draft);
    } else if (e.key === 'Backspace' && draft === '' && values.length > 0) {
      e.preventDefault();
      set(values.slice(0, -1));
    } else if (e.key === 'Escape' && draft) {
      e.preventDefault();
      draft = '';
      error = null;
    }
  }

  function onpaste(e: ClipboardEvent) {
    const text = e.clipboardData?.getData('text') ?? '';
    if (!separator.test(text.trim())) return;
    e.preventDefault();
    const [start, end] = [
      input?.selectionStart ?? draft.length,
      input?.selectionEnd ?? draft.length
    ];
    commit(draft.slice(0, start) + text + draft.slice(end));
  }

  function focusEntry(node: HTMLElement) {
    const onclick = (e: MouseEvent) => {
      if (e.target === node) input?.focus();
    };
    node.addEventListener('click', onclick);
    return () => node.removeEventListener('click', onclick);
  }

  function oninput() {
    if (error) error = null;
  }
</script>

<div
  class="ui-tags"
  class:ui-tags--error={!!error}
  class:ui-tags--disabled={disabled}
  role="group"
  aria-label={label}
  {@attach focusEntry}
>
  {#each values as value (value)}
    <span class="tag">
      <span class="tag-text" title={value}>{value}</span>
      {#if !disabled}
        <button
          type="button"
          class="tag-remove"
          aria-label="Remove {value}"
          onclick={() => remove(value)}
          ><X size={12} strokeWidth={2.25} aria-hidden="true" /></button
        >
      {/if}
    </span>
  {/each}
  <input
    {id}
    bind:this={input}
    bind:value={draft}
    class="entry"
    placeholder={values.length ? '' : placeholder}
    aria-label={id ? undefined : label}
    aria-invalid={error ? true : undefined}
    autocomplete="off"
    spellcheck="false"
    {disabled}
    {onkeydown}
    {onpaste}
    {oninput}
    onblur={() => commit(draft)}
  />
</div>

<style>
  .ui-tags {
    display: flex;
    flex-wrap: wrap;
    align-items: center;
    gap: 0.25rem;
    width: 100%;
    min-width: 0;
    min-height: 2rem;
    padding: 0.1875rem;
    border-radius: calc(var(--radius-control) * var(--corner-scale));
    corner-shape: var(--corner);
    background: color-mix(in oklab, var(--neutral-10) 6%, transparent);
    box-shadow: inset 0 0 0 0.5px color-mix(in oklab, var(--neutral-10) 6%, transparent);
    cursor: text;
    transition:
      box-shadow var(--dur-fast) ease,
      background-color var(--dur-fast) ease;
  }
  .ui-tags:hover:not(:focus-within):not(.ui-tags--disabled) {
    background: color-mix(in oklab, var(--neutral-10) 8%, transparent);
  }
  .ui-tags:focus-within {
    background: var(--bg-surface);
    box-shadow:
      inset 0 0 0 1px var(--accent-solid),
      0 0 0 3.5px color-mix(in oklab, var(--accent-solid) 22%, transparent);
  }
  .ui-tags--error,
  .ui-tags--error:hover:not(:focus-within) {
    background: color-mix(in oklab, var(--red-solid) 7%, transparent);
    box-shadow: inset 0 0 0 1px var(--red-6);
  }
  .ui-tags--error:focus-within {
    box-shadow:
      inset 0 0 0 1px var(--red-solid),
      0 0 0 3.5px color-mix(in oklab, var(--red-solid) 22%, transparent);
  }
  .ui-tags--disabled {
    opacity: 0.5;
    cursor: not-allowed;
  }
  .tag {
    display: inline-flex;
    align-items: center;
    gap: 0.125rem;
    max-width: 100%;
    min-width: 0;
    height: 1.5rem;
    padding: 0 0.125rem 0 0.5rem;
    border-radius: calc((var(--radius-control) - 0.1875rem) * var(--corner-scale));
    corner-shape: var(--corner);
    background: var(--bg-raised);
    box-shadow:
      inset 0 0 0 0.5px var(--border-default),
      var(--shadow-raised);
    color: var(--text-default);
    font-size: var(--text-footnote);
    font-feature-settings: var(--font-features-ident);
    --rond: var(--rond-ident);
  }
  .tag-text {
    min-width: 0;
    overflow-x: clip;
    text-overflow: ellipsis;
    white-space: nowrap;
  }
  .tag-remove {
    position: relative;
    display: inline-flex;
    align-items: center;
    justify-content: center;
    flex-shrink: 0;
    width: 1.25rem;
    height: 1.25rem;
    padding: 0;
    border: none;
    border-radius: calc(0.375rem * var(--corner-scale));
    corner-shape: var(--corner);
    background: none;
    color: var(--text-muted);
    cursor: pointer;
    transition:
      background-color var(--dur-fast) ease,
      color var(--dur-fast) ease;
  }
  .tag-remove::after {
    content: '';
    position: absolute;
    inset: -0.125rem;
  }
  .tag-remove:hover {
    background: var(--bg-hover);
    color: var(--text-default);
  }
  .tag-remove:focus-visible {
    outline: none;
    box-shadow: 0 0 0 3px var(--focus-ring);
  }
  .entry {
    flex: 1 0 6rem;
    min-width: 6rem;
    height: 1.5rem;
    padding: 0 0.5rem;
    border: none;
    background: none;
    color: var(--text-default);
    font: inherit;
    font-variation-settings: 'ROND' var(--rond);
    font-size: var(--text-body);
    font-feature-settings: var(--font-features-ident);
    --rond: var(--rond-ident);
  }
  .entry:focus {
    outline: var(--focus-ring-width) solid transparent;
  }
  .entry::placeholder {
    color: var(--text-muted);
  }
  .entry:disabled {
    cursor: not-allowed;
  }
  @media (pointer: coarse) {
    .entry {
      font-size: 1rem;
    }
    .tag-remove::after {
      inset: -0.75rem -0.25rem -0.75rem -0.75rem;
    }
  }
</style>
