<script lang="ts">
  import type { IconButtonProps } from '../../contracts';
  import Button from './Button.svelte';

  let { icon, label, variant = 'ghost', tooltip = undefined, ...rest }: IconButtonProps = $props();

  const name = $derived.by(() => {
    if (typeof label !== 'string' || !label.trim()) throw new Error('IconButton needs a label');
    return label;
  });
</script>

<Button {...rest} {icon} {variant} label={name} tooltip={tooltip ?? name} children={undefined} />
