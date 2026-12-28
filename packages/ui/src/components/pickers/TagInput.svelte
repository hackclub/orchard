<script lang="ts">
  import '../forms/internal/controls.css';
  import { X } from 'lucide-svelte';
  import { arrive, depart, press, reflow, resize } from '../../motion/index';
  import type { TagInputProps } from './types';
  import { tip } from '../overlays/tip.svelte';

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
  class="ui-tags ui-textbox ui-control"
  class:ui-tags--error={!!error}
  class:ui-tags--disabled={disabled}
  role="group"
  aria-label={label}
  data-error={error ? true : undefined}
  data-disabled={disabled || undefined}
  data-text-edge="md"
  {@attach focusEntry}
  {@attach resize()}
  {@attach reflow()}
>
  {#each values as value (value)}
    <span class="tag" in:arrive out:depart>
      <span class="tag-text" {@attach tip(() => value)}>{value}</span>
      {#if !disabled}
        <button
          type="button"
          class="tag-remove"
          aria-label="Remove {value}"
          onclick={() => remove(value)}
          data-press="control"
          {@attach press('control')}><X size={16} strokeWidth={1.75} aria-hidden="true" /></button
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
    --tag-r: calc(
      max(var(--radius-floor), var(--ctl-radius) - var(--space-1)) * var(--corner-scale)
    );
    position: relative;
    display: flex;
    flex-wrap: wrap;
    align-items: center;
    gap: var(--space-1);
    width: 100%;
    min-width: 0;
    min-height: var(--ctl-h);
    padding: var(--space-1);
    cursor: text;
  }
  .ui-tags--disabled {
    cursor: not-allowed;
  }
  .tag {
    display: inline-flex;
    align-items: center;
    gap: var(--space-1);
    max-width: 100%;
    min-width: 0;
    height: 1.5rem;
    padding: 0 calc(var(--space-1) / 2) 0 var(--space-2);
    border-radius: var(--tag-r);
    corner-shape: var(--corner);
    background: var(--bg-raised);
    box-shadow: var(--shadow-raised);
    color: var(--text-default);
    font-size: var(--text-callout);
    font-feature-settings: var(--font-features-ident);
    --rond: var(--rond-ident);
  }
  .ui-tags--disabled .tag {
    padding-right: var(--space-2);
  }
  .tag-text {
    min-width: 0;
    overflow-x: clip;
    text-overflow: ellipsis;
    white-space: nowrap;
  }
  .tag-remove {
    --motion-also:
      background-color var(--fade-color) var(--curve-out), color var(--fade-color) var(--curve-out);
    position: relative;
    display: inline-flex;
    align-items: center;
    justify-content: center;
    flex-shrink: 0;
    width: 1.25rem;
    height: 1.25rem;
    padding: 0;
    border: none;
    border-radius: calc(
      max(var(--radius-floor), var(--ctl-radius) - var(--space-1) - var(--space-1) / 2) *
        var(--corner-scale)
    );
    corner-shape: var(--corner);
    background: none;
    color: var(--text-muted);
    cursor: pointer;
  }
  .tag-remove::after {
    content: '';
    position: absolute;
    inset: -0.125rem;
  }
  @media (hover: hover) and (pointer: fine) {
    .tag-remove:hover {
      background-color: color-mix(in oklab, var(--neutral-10) 7%, transparent);
      color: var(--text-default);
    }
  }
  .tag-remove:focus-visible {
    outline: var(--focus-ring-width) solid var(--focus-ring-color);
    outline-offset: calc(var(--focus-ring-width) * -1);
  }
  .entry {
    flex: 1 0 6rem;
    min-width: 6rem;
    height: 1.5rem;
    padding: 0 var(--space-2);
    border: none;
    background: none;
    color: var(--text-default);
    font: inherit;
    font-variation-settings: 'ROND' var(--rond);
    font-size: var(--ctl-text);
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
    .tag-remove::after {
      inset: -0.75rem -0.25rem -0.75rem -0.75rem;
    }
  }
</style>
