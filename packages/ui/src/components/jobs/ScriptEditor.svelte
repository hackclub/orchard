<script lang="ts">
  import Dropdown from '../overlays/Dropdown.svelte';
  import Field from '../forms/Field.svelte';
  import { swap } from '../settings/motion.svelte';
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
    <code {@attach swap(() => runtime)}>{RUNTIMES[runtime].image}</code>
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
    gap: var(--gap-field);
  }
  .toolbar {
    display: flex;
    flex-wrap: wrap;
    align-items: end;
    gap: var(--gap-control) var(--gap-row);
  }
  code {
    height: var(--control-md);
    color: var(--text-muted);
    font-family: var(--font-mono);
    font-size: var(--text-footnote);
    line-height: var(--control-md);
  }
  textarea {
    display: block;
    width: 100%;
    min-height: 17.5rem;
    padding: var(--space-3) var(--space-4);
    resize: vertical;
    border: none;
    border-radius: calc(var(--radius-control-lg) * var(--corner-scale));
    corner-shape: var(--corner);
    background: var(--console-bg);
    box-shadow: inset 0 0 0 1px var(--console-edge);
    color: var(--console-text);
    font-family: var(--font-mono);
    font-size: var(--text-footnote);
    line-height: var(--lh-body);
    tab-size: 2;
  }
  textarea:focus {
    outline: var(--focus-ring-width) solid var(--focus-ring-color);
    outline-offset: var(--focus-ring-offset);
  }
  textarea::placeholder {
    color: var(--console-faint);
  }
  @media (pointer: coarse) {
    textarea {
      font-size: 1rem;
      line-height: var(--lh-title-3);
    }
  }
</style>
