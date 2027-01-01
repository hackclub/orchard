<script lang="ts">
  import { flushSync, untrack } from 'svelte';
  import type { SelectProps } from '../../contracts';
  import { withHandlers } from './internal/handlers';
  import NativeSelect from './internal/NativeSelect.svelte';
  import Options from './internal/Options.svelte';
  import SelectTrigger from './SelectTrigger.svelte';

  let { value = $bindable(''), options = undefined, ...rest }: SelectProps = $props();

  const {
    placeholder = 'Select…',
    label,
    name,
    form,
    required,
    onchange,
    ...attributes
  } = $derived(rest);
  const listName = $derived(label ?? rest['aria-label']);
  const initial = untrack(() => value);
  let root = $state<HTMLElement>();

  function choose(next: string) {
    if (next === value) return;
    value = next;
    flushSync();
    (onchange as ((value: string) => void) | undefined)?.(next);
  }
</script>

{#if options}
  <Options
    {value}
    {options}
    id={rest.id as string | undefined}
    size={rest.size}
    disabled={rest.disabled}
    label={listName}
    labelledby={rest['aria-labelledby'] as string | undefined}
    onpick={(option) => choose(option.value)}
  >
    {#snippet trigger(props, open, option)}
      <span class="picker" bind:this={root}>
        <SelectTrigger
          {...withHandlers(attributes, props)}
          class={['trigger--plain', attributes.class].filter(Boolean).join(' ')}
          block
          {open}
          {placeholder}
          value={option?.label}
          mono={option?.mono}
          aria-label={listName ? `${listName}: ${option?.label ?? placeholder}` : undefined}
        />
        {#if name || required}
          <select
            class="form-value"
            tabindex="-1"
            aria-hidden="true"
            name={name as string | undefined}
            form={form as string | undefined}
            required={!!required}
            disabled={rest.disabled}
            bind:value
            onfocus={() => root?.querySelector('button')?.focus()}
          >
            <option value="" selected={initial === ''}></option>
            {#each options as item (item.value)}
              <option value={item.value} selected={item.value === initial}>{item.label}</option>
            {/each}
          </select>
        {/if}
      </span>
    {/snippet}
  </Options>
{:else}
  <NativeSelect bind:value {...rest} />
{/if}

<style>
  .picker {
    position: relative;
    display: block;
    min-width: 0;
  }
  .form-value {
    position: absolute;
    inset: 0;
    width: 100%;
    height: 100%;
    opacity: 0;
    pointer-events: none;
  }
</style>
