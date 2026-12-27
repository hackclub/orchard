<script lang="ts">
  import { Check, Copy, X } from 'lucide-svelte';
  import type { Size } from '../../contracts';
  import Button from '../forms/Button.svelte';
  import IconButton from '../forms/IconButton.svelte';
  import { copyText } from './clipboard';

  let {
    text,
    label = 'Copy',
    caption = undefined,
    size = 'sm',
    disabled = false
  }: {
    text: string | (() => string);
    label?: string;
    caption?: string;
    size?: Size;
    disabled?: boolean;
  } = $props();

  let status = $state<'idle' | 'copied' | 'failed'>('idle');
  let timer: ReturnType<typeof setTimeout> | undefined;

  const icon = $derived(status === 'idle' ? Copy : status === 'copied' ? Check : X);
  const result = $derived(status === 'copied' ? 'Copied' : 'Copy failed');

  $effect(() => () => clearTimeout(timer));

  async function copy() {
    status = (await copyText(typeof text === 'string' ? text : text())) ? 'copied' : 'failed';
    clearTimeout(timer);
    timer = setTimeout(() => (status = 'idle'), status === 'copied' ? 1500 : 4000);
  }
</script>

{#if caption}
  <Button variant="ghost" {size} {icon} {disabled} onclick={copy}
    >{status === 'idle' ? caption : result}</Button
  >
{:else}
  <IconButton {icon} {size} {disabled} label={status === 'idle' ? label : result} onclick={copy} />
{/if}
<span class="said" role="status">{status === 'idle' ? '' : result}</span>

<style>
  .said {
    position: absolute;
    width: 1px;
    height: 1px;
    overflow: hidden;
    clip-path: inset(50%);
    white-space: nowrap;
  }
</style>
