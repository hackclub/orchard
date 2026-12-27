<script lang="ts">
  import { Dropdown, SelectTrigger } from '@orchardlabs/ui';
  import type { DropdownOption, SelectTriggerProps } from '@orchardlabs/ui';

  let {
    value = $bindable(null),
    options,
    name,
    open = false,
    ...rest
  }: Omit<SelectTriggerProps, 'value' | 'options' | 'name'> & {
    value?: string | null;
    options: DropdownOption[];
    name: string;
  } = $props();
</script>

<Dropdown
  bind:value={() => value ?? '', (next) => (value = next)}
  {options}
  ariaLabel={name}
  size={rest.size}
  shape={rest.shape}
  list="control"
>
  {#snippet trigger(props, isOpen, option)}
    <SelectTrigger
      {...rest}
      {...props}
      open={open || isOpen}
      aria-expanded={open || isOpen}
      value={option?.label}
    />
  {/snippet}
</Dropdown>
