<script lang="ts">
  import Icon from '../icons/Icon.svelte';
  import { fade } from 'svelte/transition';
  import { Image as ImageIcon } from '@lucide/svelte';
  import { arrive, depart, motionLevel, reflow } from '../../motion/index';
  import Button from '../forms/Button.svelte';
  import FilePicker from '../forms/FilePicker.svelte';
  import { FADE, tempo } from '../../tokens/springs';
  import type { ImageFieldProps } from './types';

  let {
    value = $bindable(null),
    busy = $bindable(false),
    upload,
    accept = 'image/*',
    shape = 'square',
    id = undefined,
    disabled = false,
    removable = true,
    unavailable = null,
    fallback = undefined
  }: ImageFieldProps = $props();

  let input = $state<HTMLInputElement>();
  let ready = $state<string | null>(null);
  let broken = $state<string | null>(null);
  const shown = $derived(
    !!value && value !== broken && /^(https?:|data:|blob:|\/)/.test(value) ? value : null
  );

  async function pick(e: Event & { currentTarget: HTMLInputElement }) {
    const target = e.currentTarget;
    const file = target.files?.[0];
    if (!file) return;
    busy = true;
    try {
      const url = await upload(file);
      if (url) value = url;
    } finally {
      busy = false;
      target.value = '';
    }
  }

  function settle(src: string) {
    return (image: HTMLImageElement) => {
      if (!image.complete) return;
      if (image.naturalWidth) ready = src;
      else broken = src;
    };
  }
</script>

<div class="field">
  <span class="well well--{shape}">
    {#if shown}
      <img
        out:fade={{ duration: motionLevel() === 'off' ? 0 : FADE.out * tempo() }}
        src={shown}
        alt=""
        class="image"
        class:image--ready={ready === shown}
        decoding="async"
        onload={() => (ready = shown)}
        onerror={() => (broken = shown)}
        {@attach settle(shown)}
      />
    {:else if fallback}
      {@render fallback()}
    {:else}
      <Icon icon={ImageIcon} text="body" />
    {/if}
  </span>
  {#if unavailable}
    <span class="off">{unavailable}</span>
  {:else}
    <div class="actions" {@attach reflow()}>
      <Button size="sm" loading={busy} {disabled} onclick={() => input?.click()}>
        {value ? 'Replace' : 'Upload'}
      </Button>
      {#if value && removable}
        <span class="remove" in:arrive out:depart>
          <Button
            size="sm"
            variant="ghost"
            disabled={disabled || busy}
            onclick={() => (value = null)}
          >
            Remove
          </Button>
        </span>
      {/if}
    </div>
    <FilePicker bind:element={input} {id} {accept} {disabled} onchange={pick} />
  {/if}
</div>

<style>
  .off {
    font-size: var(--text-caption);
    color: var(--text-faint);
  }
  .field {
    position: relative;
    display: flex;
    align-items: center;
    gap: var(--gap-row);
    min-width: 0;
  }
  .well {
    position: relative;
    display: grid;
    flex-shrink: 0;
    place-items: center;
    height: calc(var(--space-10) + var(--space-1));
    overflow: hidden;
    border-radius: var(--radius-field);
    corner-shape: var(--corner-capsule);
    background: var(--bg-sunken);
    color: var(--text-faint);
  }
  .well--square {
    width: calc(var(--space-10) + var(--space-1));
  }
  .well--wide {
    width: calc(var(--space-10) * 2 + var(--space-2));
  }
  .image {
    position: absolute;
    inset: 0;
    width: 100%;
    height: 100%;
    object-fit: cover;
    opacity: 0;
    transition: opacity var(--fade-in) var(--curve-out);
  }
  .image--ready {
    opacity: 1;
  }
  .actions {
    display: flex;
    align-items: center;
    gap: var(--gap-control);
  }
  .remove {
    display: inline-flex;
  }
</style>
