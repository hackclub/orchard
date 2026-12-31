<script lang="ts">
  import { Plus, Trash2 } from '@lucide/svelte';
  import { arrive, depart, reflow, resize } from '../../motion/index';
  import Button from '../forms/Button.svelte';
  import { rawToEnvVars } from '../settings/env';
  import { rowKeys } from '../settings/keys';
  import { moveFocus } from '../settings/motion.svelte';
  import type { JobStepDraft } from './types';

  let { envVars = $bindable([]) }: { envVars?: JobStepDraft['envVars'] } = $props();

  let list = $state<HTMLElement>();
  const { keysOf, plan, fresh } = rowKeys<JobStepDraft['envVars'][number]>();
  const keys = $derived(keysOf(envVars));

  function paste(event: ClipboardEvent, i: number) {
    const text = event.clipboardData?.getData('text') ?? '';
    if (!text.includes('\n') && !text.includes('=')) return;
    const parsed = rawToEnvVars(text);
    if (parsed.length === 0) return;
    event.preventDefault();
    const next = envVars
      .map((row, at) => ({ row, id: keys[at] }))
      .toSpliced(i, 1, ...parsed.map((row) => ({ row, id: fresh() })))
      .filter(({ row }, at, all) => row.key || row.value || at === all.length - 1);
    plan(next.map(({ id }) => id));
    envVars = next.map(({ row }) => row);
  }

  function remove(i: number) {
    moveFocus(list, i, '[data-env-remove] button');
    plan(keys.toSpliced(i, 1));
    envVars = envVars.toSpliced(i, 1);
  }

  function add() {
    plan([...keys, fresh()]);
    envVars = [...envVars, { key: '', value: '' }];
  }
</script>

<div class="rows" bind:this={list} {@attach reflow()} {@attach resize()}>
  {#each envVars as row, i (keys[i])}
    <div class="row" data-env-row in:arrive out:depart>
      <input
        placeholder="KEY"
        aria-label="Name of variable {i + 1}"
        autocomplete="off"
        spellcheck="false"
        bind:value={row.key}
        onpaste={(event) => paste(event, i)}
      />
      <input
        type={row.secret ? 'password' : 'text'}
        placeholder={row.secret ? 'Sealed, type to replace' : 'value'}
        aria-label="Value of variable {i + 1}"
        autocomplete="off"
        spellcheck="false"
        bind:value={row.value}
      />
      <span data-env-remove>
        <Button variant="ghost" icon={Trash2} label="Remove variable" onclick={() => remove(i)} />
      </span>
    </div>
  {/each}
  <div class="add" data-list-add>
    <Button size="sm" icon={Plus} onclick={add}>Add variable</Button>
  </div>
</div>

<style>
  .rows {
    display: flex;
    flex-direction: column;
    gap: var(--gap-control);
  }
  .rows:global([data-resizing]) {
    margin: calc(var(--space-1) * -1);
    padding: var(--space-1);
  }
  .row {
    display: grid;
    grid-template-columns: minmax(0, 1fr) minmax(0, 1.4fr) auto;
    align-items: center;
    gap: var(--gap-control);
  }
  input {
    width: 100%;
    min-width: 0;
    text-overflow: ellipsis;
    height: var(--control-md);
    padding: 0 var(--control-pad);
    border: none;
    border-radius: var(--radius-field);
    corner-shape: var(--corner-capsule);
    background: var(--fill-soft);
    box-shadow: inset 0 0 0 1px var(--border-default);
    color: var(--text-default);
    font-family: var(--font-mono);
    font-size: var(--text-callout);
    line-height: var(--lh-callout);
    transition: background-color var(--fade-color) var(--curve-out);
  }
  @media (hover: hover) and (pointer: fine) {
    input:hover {
      background: var(--fill-medium);
    }
  }
  input:focus-visible {
    outline: var(--focus-ring-width) solid var(--focus-ring-color);
    outline-offset: 0;
    background: var(--bg-surface);
    box-shadow: none;
  }
  input::placeholder {
    color: var(--text-faint);
  }
  @media (pointer: coarse) {
    input {
      font-size: var(--text-touch);
    }
  }
</style>
