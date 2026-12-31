<script lang="ts">
  import Icon from '../icons/Icon.svelte';
  import { Camera, Trash2, Upload } from '@lucide/svelte';
  import { press } from '../../motion/index';
  import FilePicker from '../forms/FilePicker.svelte';
  import Spinner from '../content/Spinner.svelte';
  import Menu from '../overlays/Menu.svelte';
  import MenuItem from '../overlays/MenuItem.svelte';
  import type { AvatarEditProps } from './types';

  let {
    label,
    size = 64,
    busy = false,
    editable = true,
    removable = false,
    accept = 'image/jpeg,image/png,image/gif,image/webp',
    onchange,
    onremove = undefined,
    children
  }: AvatarEditProps = $props();

  let input = $state<HTMLInputElement>();
</script>

{#if editable}
  <Menu placement="bottom-start">
    {#snippet trigger(props)}
      <button
        {...props}
        type="button"
        class="avatar avatar--edit"
        class:avatar--busy={busy}
        style:--avatar-size="{size}px"
        aria-label={label}
        disabled={busy}
        {@attach press('tint')}
      >
        <span class="photo">{@render children()}</span>
        <span class="veil" aria-hidden="true">
          {#if busy}<Spinner size={16} />{:else}<Icon icon={Camera} text="body" />{/if}
        </span>
      </button>
    {/snippet}
    <MenuItem icon={Upload} onclick={() => input?.click()}>Upload a photo</MenuItem>
    {#if removable && onremove}
      <MenuItem icon={Trash2} danger onclick={onremove}>Remove photo</MenuItem>
    {/if}
  </Menu>
  <FilePicker
    bind:element={input}
    {accept}
    onchange={(e) => {
      onchange(e);
      e.currentTarget.value = '';
    }}
  />
{:else}
  <span class="avatar" style:--avatar-size="{size}px"
    ><span class="photo">{@render children()}</span></span
  >
{/if}

<style>
  .avatar {
    position: relative;
    display: grid;
    width: var(--avatar-size);
    height: var(--avatar-size);
    flex-shrink: 0;
    padding: 0;
    border: none;
    border-radius: calc(var(--avatar-radius, var(--radius-card)) * var(--corner-scale));
    corner-shape: var(--corner);
    background: var(--bg-sunken);
  }
  .photo,
  .veil {
    display: grid;
    grid-area: 1 / 1;
    place-items: center;
    min-width: 0;
    min-height: 0;
    overflow: clip;
    border-radius: inherit;
    corner-shape: inherit;
  }
  .photo {
    box-shadow: inset 0 0 0 1px var(--border-default);
  }
  .photo > :global(*) {
    width: 100%;
    height: 100%;
    border-radius: 0;
    outline: none;
  }
  .avatar--edit {
    cursor: pointer;
  }
  .veil {
    background: color-mix(in oklab, black 60%, transparent);
    color: var(--on-media);
    opacity: 0;
    transition: opacity var(--fade-color) var(--curve-out);
  }
  .photo > :global(*) {
    transition: color var(--fade-color) var(--curve-out);
  }
  .avatar--edit:is(:focus-visible, :global([aria-expanded='true'])) .photo > :global(*),
  .avatar--busy .photo > :global(*) {
    color: transparent;
  }
  @media (hover: hover) and (pointer: fine) {
    .avatar--edit:is(:hover) .photo > :global(*) {
      color: transparent;
    }
  }
  .avatar--edit:focus-visible .veil,
  .avatar--edit:global([aria-expanded='true']) .veil,
  .avatar--busy .veil {
    opacity: 1;
  }
  @media (hover: hover) and (pointer: fine) {
    .avatar--edit:hover .veil {
      opacity: 1;
    }
  }
</style>
