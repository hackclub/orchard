<script lang="ts">
  import { Eye, EyeOff } from 'lucide-svelte';
  import IconButton from '../forms/IconButton.svelte';
  import Input from '../forms/Input.svelte';
  import type { SecretInputProps } from './types';

  let {
    value = $bindable(''),
    placeholder = '',
    size = 'md',
    ...rest
  }: SecretInputProps = $props();

  let shown = $state(false);
</script>

<Input
  {...rest}
  {size}
  {placeholder}
  type={shown ? 'text' : 'password'}
  autocomplete="off"
  spellcheck="false"
  mono={shown && !!value}
  bind:value
>
  {#snippet suffix()}
    <IconButton
      size="sm"
      icon={shown ? EyeOff : Eye}
      label={shown ? 'Hide' : 'Show'}
      onclick={() => (shown = !shown)}
    />
  {/snippet}
</Input>
