<script lang="ts">
  import type { SelectProps } from '../../contracts';
  import Dropdown from '../overlays/Dropdown.svelte';
  import NativeSelect from './internal/NativeSelect.svelte';
  import SelectTrigger from './SelectTrigger.svelte';

  let { value = $bindable(''), options = undefined, ...rest }: SelectProps = $props();

  const {
    placeholder = 'Select…',
    label,
    name,
    form,
    required,
    onchange,
    onkeydown,
    ...attributes
  } = $derived(rest);
  const listName = $derived(label ?? rest['aria-label']);
  let root = $state<HTMLElement>();
</script>

{#if options}
  <Dropdown
    bind:value
    {options}
    id={rest.id as string | undefined}
    size={rest.size}
    list="control"
    disabled={rest.disabled}
    ariaLabel={listName}
    ariaLabelledby={rest['aria-labelledby'] as string | undefined}
    onchange={onchange as ((value: string) => void) | undefined}
  >
    {#snippet trigger(props, open, option)}
      <span class="picker" bind:this={root}>
        <SelectTrigger
          {...attributes}
          {...props}
          block
          {open}
          {placeholder}
          value={option?.label}
          mono={option?.mono}
          aria-label={listName ? `${listName}: ${option?.label ?? placeholder}` : undefined}
          onkeydown={(event: KeyboardEvent) => {
            if (typeof onkeydown === 'function') onkeydown(event);
            if (!event.defaultPrevented && typeof props.onkeydown === 'function')
              props.onkeydown(event);
          }}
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
            {value}
            onfocus={() => root?.querySelector('button')?.focus()}
          >
            <option value=""></option>
            {#each options as item (item.value)}
              <option value={item.value}>{item.label}</option>
            {/each}
          </select>
        {/if}
      </span>
    {/snippet}
  </Dropdown>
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
