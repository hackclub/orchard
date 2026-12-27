<script lang="ts">
  import Dropdown from '../overlays/Dropdown.svelte';
  import Field from '../forms/Field.svelte';
  import Input from '../forms/Input.svelte';
  import { CRON_PRESETS, describeCron, validateCron } from './cron';
  import type { ScheduleFieldProps } from './types';

  let { scheduleCron = $bindable(null) }: ScheduleFieldProps = $props();

  const presetFor = (cron: string | null) => {
    if (!cron) return 'none';
    return CRON_PRESETS.some((preset) => preset.value === cron) ? cron : 'custom';
  };
  const options = [
    { value: 'none', label: 'Manual only' },
    ...CRON_PRESETS,
    { value: 'custom', label: 'Custom cron…' }
  ];

  let last = scheduleCron;
  let preset = $state(presetFor(scheduleCron));
  let custom = $state(presetFor(scheduleCron) === 'custom' ? (scheduleCron ?? '') : '');

  $effect(() => {
    if (scheduleCron === last) return;
    last = scheduleCron;
    preset = presetFor(scheduleCron);
    if (preset === 'custom') custom = scheduleCron ?? '';
  });

  function save(cron: string | null) {
    scheduleCron = cron;
    last = cron;
  }

  function pick(value: string) {
    if (value === 'none') save(null);
    else save(value === 'custom' ? custom.trim() || null : value);
  }

  const error = $derived(
    preset === 'custom' && custom.trim() ? (validateCron(custom) ?? undefined) : undefined
  );
</script>

<div class="fields">
  <Field label="Schedule">
    <Dropdown bind:value={preset} {options} onchange={pick} />
  </Field>
  {#if preset === 'custom'}
    <Field label="Cron expression" {error}>
      <span class="mono">
        <Input
          type="text"
          placeholder="0 2 * * *"
          bind:value={custom}
          oninput={() => save(custom.trim() || null)}
        />
      </span>
    </Field>
  {/if}
</div>
{#if scheduleCron && !error}
  <p class="preview">
    <span class="dot"></span>
    {describeCron(scheduleCron, null)}
    {#if preset === 'custom'}<code>{scheduleCron}</code>{/if}
  </p>
{/if}

<style>
  .fields {
    display: grid;
    gap: 0.75rem;
  }
  @media (min-width: 48rem) {
    .fields {
      grid-template-columns: repeat(2, minmax(0, 1fr));
    }
  }
  .mono {
    display: contents;
  }
  .mono :global(input) {
    font-family: var(--font-mono);
    font-size: var(--text-body);
    line-height: var(--lh-body);
  }
  .preview {
    display: flex;
    align-items: center;
    gap: 0.45rem;
    margin-top: 0.65rem;
    color: var(--text-default);
    font-size: var(--text-caption);
    line-height: var(--lh-caption);
  }
  .dot {
    flex-shrink: 0;
    width: 7px;
    height: 7px;
    border-radius: var(--radius-pill);
    background: var(--hue-violet);
  }
  code {
    padding: 0.1rem 0.35rem;
    border: 1px solid var(--border-default);
    border-radius: var(--radius-xs);
    background: var(--bg-sunken);
    font-family: inherit;
    font-feature-settings: var(--font-features-ident);
    --rond: var(--rond-ident);
  }
</style>
