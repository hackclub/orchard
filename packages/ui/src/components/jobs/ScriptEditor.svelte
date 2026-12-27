<script lang="ts">
  import Dropdown from '../overlays/Dropdown.svelte';
  import Field from '../forms/Field.svelte';
  import type { JobScriptRuntime } from './types';

  let {
    script = $bindable(''),
    runtime = $bindable('bash')
  }: { script?: string; runtime?: JobScriptRuntime } = $props();

  const RUNTIMES: Record<JobScriptRuntime, { label: string; image: string; placeholder: string }> =
    {
      bash: {
        label: 'Bash',
        image: 'debian:12-slim',
        placeholder: '#!/bin/bash\nset -euo pipefail\n\necho "hello from orchard"'
      },
      python: {
        label: 'Python 3.12',
        image: 'python:3.12-slim',
        placeholder: 'import os\n\nprint("hello from orchard")'
      },
      node: {
        label: 'Node 24',
        image: 'node:24-slim',
        placeholder: 'console.log("hello from orchard");'
      }
    };
  const options = Object.entries(RUNTIMES).map(([value, { label, image }]) => ({
    value,
    label,
    description: image
  }));

  function indent(event: KeyboardEvent & { currentTarget: HTMLTextAreaElement }) {
    if (event.key !== 'Tab' || event.shiftKey) return;
    event.preventDefault();
    const { currentTarget: area } = event;
    const { selectionStart: start, selectionEnd: end } = area;
    script = `${script.slice(0, start)}  ${script.slice(end)}`;
    requestAnimationFrame(() => area.setSelectionRange(start + 2, start + 2));
  }
</script>

<div class="editor">
  <div class="toolbar">
    <Field label="Language">
      <Dropdown
        bind:value={() => runtime, (value) => (runtime = value as JobScriptRuntime)}
        {options}
      />
    </Field>
    <code>{RUNTIMES[runtime].image}</code>
  </div>
  <textarea
    aria-label="Script"
    spellcheck="false"
    autocomplete="off"
    autocapitalize="off"
    placeholder={RUNTIMES[runtime].placeholder}
    bind:value={script}
    onkeydown={indent}></textarea>
</div>

<style>
  .editor {
    display: flex;
    flex-direction: column;
    gap: 0.6rem;
  }
  .toolbar {
    display: flex;
    align-items: end;
    gap: 0.75rem;
  }
  code {
    margin-bottom: 0.7rem;
    padding: 0.1rem 0.35rem;
    border: 1px solid var(--border-default);
    border-radius: var(--radius-xs);
    background: var(--bg-sunken);
    color: var(--text-default);
    font-family: inherit;
    font-size: var(--text-caption);
    line-height: var(--lh-caption);
    font-feature-settings: var(--font-features-ident);
    --rond: var(--rond-ident);
  }
  textarea {
    width: 100%;
    min-height: 280px;
    padding: 0.85rem 1rem;
    resize: vertical;
    border: 1px solid var(--border-default);
    border-radius: var(--radius-md);
    background: var(--console-bg);
    color: var(--console-text);
    font-family: var(--font-mono);
    font-size: var(--text-footnote);
    line-height: 1.55;
    tab-size: 2;
  }
  textarea:focus {
    border-color: color-mix(in srgb, var(--job-live) 45%, var(--border-default));
    outline: none;
  }
  textarea:focus-visible {
    outline: var(--focus-ring-width) solid var(--focus-ring-color);
    outline-offset: var(--focus-ring-offset);
  }
  textarea::placeholder {
    color: var(--console-faint);
  }
</style>
