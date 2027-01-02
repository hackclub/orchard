<script lang="ts">
  import Dropdown from '../overlays/Dropdown.svelte';
  import Field from '../forms/Field.svelte';
  import Input from '../forms/Input.svelte';
  import { unfold } from '../settings/motion.svelte';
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
    <div transition:unfold>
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
    </div>
  {/if}
</div>
{#if scheduleCron && !error}
  <p class="preview" transition:unfold>
    <span class="dot"></span>
    {describeCron(scheduleCron, null)}
    {#if preset === 'custom'}<code>{scheduleCron}</code>{/if}
  </p>
{/if}

<style>
  .fields {
    display: flex;
    flex-direction: column;
    gap: var(--space-3);
  }
  @media (min-width: 48rem) {
    .fields {
      display: grid;
      grid-template-columns: repeat(2, minmax(0, 1fr));
      align-items: start;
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
    flex-wrap: wrap;
    align-items: center;
    gap: var(--space-1) calc(var(--space-1) * 1.8);
    margin: calc(var(--space-1) * 2.6) 0 0;
    color: var(--text-default);
    font-size: var(--text-caption);
    line-height: var(--lh-caption);
  }
  .dot {
    flex-shrink: 0;
    width: 7px;
    height: 7px;
    border-radius: 50%;
    background: var(--hue-violet);
  }
  code {
    padding: calc(var(--space-1) * 0.4) calc(var(--space-1) * 1.4);
    border: 1px solid transparent;
    border-radius: calc(var(--radius-floor) * var(--corner-scale));
    corner-shape: var(--corner);
    background: var(--bg-sunken);
    font-family: inherit;
    font-feature-settings: var(--font-features-ident);
    --rond: var(--rond-ident);
    overflow-wrap: anywhere;
  }
</style>
