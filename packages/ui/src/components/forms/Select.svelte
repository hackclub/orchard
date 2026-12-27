<script lang="ts">
  import type { SelectProps } from '../../contracts';
  import Dropdown from '../overlays/Dropdown.svelte';
  import NativeSelect from './internal/NativeSelect.svelte';

  let { value = $bindable(''), options = undefined, ...rest }: SelectProps = $props();
</script>

{#if options}
  <Dropdown
    bind:value
    {options}
    id={rest.id as string | undefined}
    size={rest.size}
    disabled={rest.disabled}
    placeholder={rest.placeholder}
    ariaLabel={rest.label ?? rest['aria-label']}
    ariaLabelledby={rest['aria-labelledby'] as string | undefined}
    tooltip={rest.tooltip}
    class={rest.class}
    onchange={rest.onchange as ((value: string) => void) | undefined}
  />
{:else}
  <NativeSelect bind:value {...rest} />
{/if}
