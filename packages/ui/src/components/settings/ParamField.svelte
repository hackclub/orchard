<script lang="ts">
  import Button from '../forms/Button.svelte';
  import Field from '../forms/Field.svelte';
  import Input from '../forms/Input.svelte';
  import SegmentedControl from '../forms/SegmentedControl.svelte';
  import ToggleRow from '../forms/ToggleRow.svelte';
  import Dropdown from '../overlays/Dropdown.svelte';
  import SecretInput from './SecretInput.svelte';
  import { unfold } from './motion.svelte';
  import type { ParamFieldProps } from './types';

  const SEGMENTED_MAX = 4;

  let {
    param,
    value = $bindable(),
    error = null,
    disabled = false,
    suggestion = null,
    onblur = undefined
  }: ParamFieldProps = $props();

  const id = $derived(`param-${param.name}`);
  const set = (next: ParamFieldProps['value']) => (value = next);
  const options = $derived((param.options ?? []).map((o) => ({ value: o.value, label: o.label })));
</script>

<div class="param">
  {#if param.type === 'boolean'}
    <ToggleRow
      label={param.displayName}
      hint={param.description ?? null}
      bind:checked={() => value ?? false, set}
      {disabled}
    />
  {:else if param.type === 'select'}
    <Field
      label={param.displayName}
      hint={param.description}
      {error}
      for={id}
      required={param.required}
    >
      {#if options.length <= SEGMENTED_MAX}
        <SegmentedControl
          label={param.displayName}
          size="sm"
          {options}
          {disabled}
          bind:value={() => value ?? '', set}
        />
      {:else}
        <Dropdown {id} {options} {disabled} bind:value={() => value ?? '', set} />
      {/if}
    </Field>
  {:else if param.type === 'secret'}
    <Field
      label={param.displayName}
      hint={param.description}
      {error}
      for={id}
      required={param.required}
    >
      <SecretInput
        {id}
        {disabled}
        placeholder={param.placeholder ?? ''}
        bind:value={() => value ?? '', set}
      />
    </Field>
  {:else if param.type === 'number'}
    <Field
      label={param.displayName}
      hint={param.description}
      {error}
      for={id}
      required={param.required}
    >
      <Input
        {id}
        type="number"
        width="short"
        min={param.validation?.min}
        max={param.validation?.max}
        suffix={param.unit}
        error={!!error}
        {disabled}
        {onblur}
        bind:value={() => value ?? '', set}
      />
    </Field>
  {:else}
    <Field label={param.displayName} {error} for={id} required={param.required}>
      <Input
        {id}
        placeholder={param.placeholder || ''}
        error={!!error}
        {disabled}
        {onblur}
        bind:value={() => value ?? '', set}
      />
      {#snippet hint()}
        {param.description ?? ''}
        {#if suggestion && value !== suggestion}
          <span class="suggest" transition:unfold>
            <Button size="sm" variant="tinted" {disabled} onclick={() => (value = suggestion)}>
              Use {suggestion}
            </Button>
          </span>
        {/if}
      {/snippet}
    </Field>
  {/if}
</div>

<style>
  .param {
    --field-depth: var(--depth-recessed);
    --select-fill: var(--bg-raised);
    --select-sheen: var(--depth-sheen);
    --select-depth: var(--depth-raised);
    display: contents;
  }
  .suggest {
    display: block;
    padding-top: var(--gap-label);
  }
</style>
