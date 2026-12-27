<script lang="ts">
  import { Plus, Trash2 } from 'lucide-svelte';
  import { rawToEnvVars } from '../settings/env';
  import type { JobStepDraft } from './types';

  let { envVars = $bindable([]) }: { envVars?: JobStepDraft['envVars'] } = $props();

  function paste(event: ClipboardEvent, i: number) {
    const text = event.clipboardData?.getData('text') ?? '';
    if (!text.includes('\n') && !text.includes('=')) return;
    const parsed = rawToEnvVars(text);
    if (parsed.length === 0) return;
    event.preventDefault();
    const next = envVars.toSpliced(i, 1, ...parsed);
    envVars = next.filter((row, at) => row.key || row.value || at === next.length - 1);
  }
</script>

<div class="rows">
  {#each envVars as row, i (i)}
    <div class="row">
      <input
        placeholder="KEY"
        aria-label="Name of variable {i + 1}"
        bind:value={row.key}
        onpaste={(event) => paste(event, i)}
      />
      <input
        type={row.secret ? 'password' : 'text'}
        placeholder={row.secret ? 'Sealed, type to replace' : 'value'}
        aria-label="Value of variable {i + 1}"
        bind:value={row.value}
      />
      <button
        type="button"
        class="remove"
        aria-label="Remove variable"
        onclick={() => (envVars = envVars.toSpliced(i, 1))}
      >
        <Trash2 size={14} />
      </button>
    </div>
  {/each}
  <button
    type="button"
    class="add"
    onclick={() => (envVars = [...envVars, { key: '', value: '' }])}
  >
    <Plus size={13} />
    Add variable
  </button>
</div>

<style>
  .rows {
    display: flex;
    flex-direction: column;
    gap: 0.5rem;
  }
  .row {
    display: grid;
    grid-template-columns: minmax(0, 1fr) minmax(0, 1.4fr) auto;
    align-items: center;
    gap: 0.5rem;
  }
  input {
    width: 100%;
    min-width: 0;
    padding: 0.625rem 0.875rem;
    border: 1px solid var(--border-default);
    border-radius: var(--radius-lg);
    background: var(--bg-surface);
    color: var(--text-default);
    font-family: var(--font-mono);
    font-size: var(--text-footnote);
    line-height: var(--lh-footnote);
    transition:
      border-color var(--dur-fast) ease,
      box-shadow var(--dur-fast) ease;
  }
  input:focus {
    border-color: var(--accent);
    outline-style: none;
    box-shadow: 0 0 0 3px color-mix(in srgb, var(--accent) 12%, transparent);
  }
  input::placeholder {
    color: color-mix(in srgb, var(--text-muted) 65%, transparent);
  }
  .remove,
  .add {
    display: inline-flex;
    align-items: center;
    background: none;
    color: var(--text-muted);
    cursor: pointer;
    transition:
      color var(--dur-fast) ease,
      background-color var(--dur-fast) ease,
      border-color var(--dur-fast) ease;
  }
  .remove {
    justify-content: center;
    width: 32px;
    height: 32px;
    padding: 0;
    border: none;
    border-radius: var(--radius-sm);
  }
  .remove:hover {
    background: color-mix(in srgb, var(--status-error) 10%, transparent);
    color: var(--status-error);
  }
  .add {
    align-self: flex-start;
    gap: 0.35rem;
    padding: 0.25rem 0.6rem;
    border: 1px dashed var(--border-default);
    border-radius: var(--radius-sm);
    font-size: var(--text-caption);
    line-height: var(--lh-caption);
    font-weight: 600;
  }
  .add:hover {
    border-color: var(--text-muted);
    color: var(--text-default);
  }
  .remove:focus-visible,
  .add:focus-visible {
    outline: var(--focus-ring-width) solid var(--focus-ring-color);
    outline-offset: var(--focus-ring-offset);
  }
</style>
