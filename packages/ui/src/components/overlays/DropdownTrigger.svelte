<script lang="ts">
  import type { Snippet } from 'svelte';
  import type { Shape, Size } from '../../contracts';
  import Glyph from './Glyph.svelte';
  import Spinner from './Spinner.svelte';

  let {
    value = undefined,
    placeholder,
    leading = undefined,
    open = false,
    loading = false,
    size = 'md',
    shape = 'rounded',
    mono = false,
    class: className = '',
    ...rest
  }: {
    value?: string;
    placeholder: string;
    leading?: Snippet;
    open?: boolean;
    loading?: boolean;
    size?: Size;
    shape?: Shape;
    mono?: boolean;
    class?: string;
    [key: string]: unknown;
  } = $props();
</script>

<button
  type="button"
  class="trigger trigger--{size} {className}"
  class:trigger--capsule={shape === 'capsule'}
  class:trigger--open={open}
  aria-busy={loading || undefined}
  {...rest}
>
  {#if leading}<span class="leading">{@render leading()}</span>{/if}
  <span class="value" class:value--empty={!value} class:value--mono={mono && !!value}
    >{value || placeholder}</span
  >
  <span class="end">
    {#if loading}<Spinner size={13} />{:else}<Glyph name="updown" size={14} />{/if}
  </span>
</button>

<style>
  .trigger {
    display: flex;
    align-items: center;
    gap: 0.5rem;
    min-width: 0;
    width: 100%;
    height: 2rem;
    padding: 0 0.5rem 0 0.625rem;
    border: none;
    border-radius: calc(var(--radius-control) * var(--corner-scale));
    corner-shape: var(--corner);
    background: var(--bg-raised);
    box-shadow: var(--shadow-raised);
    color: var(--text-default);
    font: inherit;
    font-variation-settings: 'ROND' var(--rond);
    font-size: var(--text-body);
    line-height: var(--lh-body);
    text-align: left;
    cursor: pointer;
    transition: background-color var(--dur-fast) ease;
  }
  .trigger--sm {
    height: 1.75rem;
    padding: 0 0.4375rem 0 0.5rem;
    border-radius: calc(var(--radius-sm) * var(--corner-scale));
    font-size: var(--text-callout);
  }
  .trigger--lg {
    gap: 0.5rem;
    height: 2.25rem;
    padding: 0 0.5625rem 0 0.6875rem;
    border-radius: calc(var(--radius-md) * var(--corner-scale));
    font-size: var(--text-headline);
    line-height: var(--lh-headline);
  }
  .trigger:hover:not(:disabled),
  .trigger--open {
    background: var(--bg-hover);
  }
  .trigger:active:not(:disabled) {
    background: var(--bg-active);
  }
  .trigger:focus-visible {
    outline: none;
    box-shadow:
      inset 0 0 0 1px var(--accent-solid),
      0 0 0 3px var(--focus-ring);
  }
  .trigger:disabled {
    opacity: 0.5;
    cursor: not-allowed;
  }
  .leading {
    display: inline-flex;
    flex-shrink: 0;
  }
  .value {
    min-width: 0;
    overflow: hidden;
    font-weight: var(--weight-medium);
    text-overflow: ellipsis;
    white-space: nowrap;
  }
  .value--mono {
    font-feature-settings: var(--font-features-ident);
    --rond: var(--rond-ident);
    font-weight: var(--weight-regular);
  }
  .value--empty {
    font-weight: var(--weight-regular);
    color: var(--text-muted);
  }
  .end {
    display: inline-flex;
    flex-shrink: 0;
    margin-left: auto;
    color: var(--text-muted);
  }
  .trigger--capsule {
    border-radius: var(--radius-pill);
    corner-shape: round;
  }
  .trigger--capsule.trigger--sm {
    padding-inline: 0.75rem 0.5rem;
  }
</style>
