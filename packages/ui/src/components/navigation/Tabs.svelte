<script lang="ts" generics="T extends string">
  import { ui } from '../../config.svelte';
  import type { TabsProps } from '../../contracts';
  import Bar from './tabs/Bar.svelte';
  import Refined from './tabs/Refined.svelte';
  import Strip from './tabs/Strip.svelte';
  import Track from './tabs/Track.svelte';

  let { value = $bindable(), variant = 'pill', ...rest }: TabsProps<T> = $props();
</script>

{#if ui.refined}
  <Refined {...rest} {variant} bind:value />
{:else if variant === 'toolbar'}
  <Bar {...rest} bind:value />
{:else if variant === 'accent' || variant === 'card'}
  <Track {...rest} {variant} bind:value />
{:else}
  <Strip {...rest} {variant} bind:value />
{/if}
