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

  let escaped = false;

  function indent(event: KeyboardEvent & { currentTarget: HTMLTextAreaElement }) {
    if (event.key === 'Escape') {
      escaped = true;
      return;
    }
    const held = event.shiftKey || event.metaKey || event.ctrlKey || event.altKey;
    const leave = escaped;
    escaped = false;
    if (event.key !== 'Tab' || held || leave) return;
    event.preventDefault();
    const { currentTarget: area } = event;
    area.setRangeText('  ', area.selectionStart, area.selectionEnd, 'end');
    area.dispatchEvent(new Event('input', { bubbles: true }));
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
    onkeydown={indent}
    onblur={() => (escaped = false)}></textarea>
</div>

<style>
  .editor {
    display: flex;
    flex-direction: column;
    gap: var(--space-2);
  }
  .toolbar {
    display: flex;
    flex-wrap: wrap;
    align-items: end;
    gap: var(--space-2) var(--space-3);
  }
  code {
    margin-bottom: var(--space-3);
    padding: 0 var(--space-1);
    border: 1px solid transparent;
    border-radius: calc(var(--radius-floor) * var(--corner-scale));
    corner-shape: var(--corner);
    background: var(--bg-sunken);
    color: var(--text-default);
    font-family: inherit;
    font-size: var(--text-caption);
    line-height: var(--lh-caption);
    font-feature-settings: var(--font-features-ident);
    --rond: var(--rond-ident);
  }
  textarea {
    display: block;
    width: 100%;
    min-height: 280px;
    padding: var(--space-3) var(--space-4);
    resize: vertical;
    border: 1px solid var(--control-edge);
    border-radius: calc(var(--radius-field) * var(--corner-scale));
    corner-shape: var(--corner);
    background: var(--console-bg);
    color: var(--console-text);
    font-family: var(--font-mono);
    font-size: var(--text-footnote);
    line-height: 1.55;
    tab-size: 2;
  }
  textarea:focus-visible {
    outline: var(--focus-ring-width) solid var(--focus-ring-color);
    outline-offset: 0;
  }
  textarea::placeholder {
    color: var(--console-faint);
  }
  @media (pointer: coarse) {
    textarea {
      font-size: var(--text-touch);
      line-height: var(--lh-title-3);
    }
  }
</style>
