<script lang="ts">
  import { setContext } from 'svelte';
  import type { Size } from '../../contracts';
  import { press } from '../../motion/index';
  import Button from '../forms/Button.svelte';
  import { tip } from '../overlays/tip.svelte';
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
  const name = $derived(status === 'idle' ? label : result);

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
  <button
    type="button"
    class="copy copy--{size}"
    {disabled}
    aria-label={name}
    onclick={copy}
    {@attach tip(() => name)}
    {@attach press('control')}
  >
    <span class="hit" aria-hidden="true"></span>
    <CopyMark size={size === 'sm' ? 14 : 16} />
  </button>
{/if}
<span class="said" role="status">{status === 'idle' ? '' : result}</span>

<style>
  .copy {
    --motion-also: background-color var(--dur-fast) ease, color var(--dur-fast) ease;
    position: relative;
    display: inline-grid;
    flex-shrink: 0;
    place-items: center;
    width: var(--control-sm);
    height: var(--control-sm);
    padding: 0;
    border: none;
    border-radius: 50%;
    background: none;
    color: var(--text-muted);
    cursor: pointer;
  }
  .copy--md {
    width: var(--control-md);
    height: var(--control-md);
  }
  .copy--lg {
    width: var(--control-lg);
    height: var(--control-lg);
  }
  .copy:disabled {
    color: var(--text-faint);
    cursor: default;
  }
  .copy:focus-visible {
    outline: var(--focus-ring-width) solid var(--focus-ring-color);
    outline-offset: calc(var(--focus-ring-width) * -1);
  }
  @media (hover: hover) and (pointer: fine) {
    .copy:hover:not(:disabled) {
      background: var(--bg-hover);
      color: var(--text-default);
    }
  }
  .hit {
    display: none;
  }
  @media (pointer: coarse) {
    .hit {
      position: absolute;
      top: 50%;
      left: 50%;
      display: block;
      width: 2.75rem;
      height: 2.75rem;
      translate: -50% -50%;
    }
  }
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
