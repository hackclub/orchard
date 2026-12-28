<script lang="ts">
  import { fade } from 'svelte/transition';
  import { Image as ImageIcon } from 'lucide-svelte';
  import { arrive, depart, motionLevel, reflow } from '../../motion/index';
  import Button from '../forms/Button.svelte';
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
      <ImageIcon size={16} aria-hidden="true" />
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
    <input
      bind:this={input}
      {id}
      class="file"
      type="file"
      tabindex="-1"
      {accept}
      {disabled}
      onchange={pick}
    />
  {/if}
</div>

<style>
  .off {
    font-size: var(--text-footnote);
    line-height: var(--lh-footnote);
    color: var(--text-muted);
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
    height: 2.5rem;
    overflow: hidden;
    border-radius: calc(var(--radius-control) * var(--corner-scale));
    corner-shape: var(--corner);
    background: var(--bg-sunken);
    box-shadow: inset 0 0 0 0.5px var(--border-default);
    color: var(--text-faint);
  }
  .well--square {
    width: 2.5rem;
  }
  .well--wide {
    width: 5rem;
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
  .file {
    position: absolute;
    width: 1px;
    height: 1px;
    opacity: 0;
    pointer-events: none;
  }
</style>
