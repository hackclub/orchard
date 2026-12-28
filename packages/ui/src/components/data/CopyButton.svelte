<script lang="ts">
  import { setContext } from 'svelte';
  import type { Size } from '../../contracts';
  import Button from '../forms/Button.svelte';
  import IconButton from '../forms/IconButton.svelte';
  import { copyText } from './clipboard';
  import CopyMark, { COPY_STATUS, type CopyStatus } from './CopyMark.svelte';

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

  let status = $state<CopyStatus>('idle');
  let timer: ReturnType<typeof setTimeout> | undefined;

  const result = $derived(status === 'copied' ? 'Copied' : 'Copy failed');

  const faces = $derived([
    { id: 'idle', text: caption },
    { id: 'copied', text: 'Copied' },
    { id: 'failed', text: 'Failed' }
  ]);

  setContext(COPY_STATUS, () => status);

  $effect(() => () => clearTimeout(timer));

  async function copy() {
    status = (await copyText(typeof text === 'string' ? text : text())) ? 'copied' : 'failed';
    clearTimeout(timer);
    timer = setTimeout(() => (status = 'idle'), status === 'copied' ? 1500 : 4000);
  }
</script>

{#if caption}
  <Button variant="ghost" {size} icon={CopyMark} {disabled} onclick={copy}
    ><span class="faces"
      >{#each faces as face (face.id)}<span
          class="face"
          class:face--on={status === face.id}
          aria-hidden={status !== face.id}>{face.text}</span
        >{/each}</span
    ></Button
  >
{:else}
  <IconButton
    icon={CopyMark}
    {size}
    {disabled}
    label={status === 'idle' ? label : result}
    onclick={copy}
  />
{/if}
<span class="said" role="status">{status === 'idle' ? '' : result}</span>

<style>
  .faces {
    display: inline-grid;
  }
  .face {
    grid-area: 1 / 1;
    text-align: start;
    opacity: 0;
    transition: opacity var(--fade-in) var(--curve-out);
  }
  .face--on {
    opacity: 1;
  }
  .said {
    position: absolute;
    width: 1px;
    height: 1px;
    overflow: hidden;
    clip-path: inset(50%);
    white-space: nowrap;
  }
</style>
