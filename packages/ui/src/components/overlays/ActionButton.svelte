<script lang="ts">
  import type { Snippet } from 'svelte';

  let {
    variant,
    disabled = false,
    focusFirst = false,
    onclick,
    children
  }: {
    variant: 'ghost' | 'danger' | 'primary';
    disabled?: boolean;
    focusFirst?: boolean;
    onclick: () => void;
    children: Snippet;
  } = $props();
</script>

<button
  type="button"
  class="action action--{variant}"
  data-focus-first={focusFirst ? '' : undefined}
  {disabled}
  {onclick}
>
  <span class="text">{@render children()}</span>
</button>

<style>
  .action {
    display: inline-flex;
    align-items: center;
    justify-content: center;
    min-width: 0;
    height: 2rem;
    padding: 0 0.8125rem;
    border: none;
    border-radius: var(--radius-pill);
    background: transparent;
    color: var(--text-default);
    font: inherit;
    font-variation-settings: 'ROND' var(--rond);
    font-size: var(--text-body);
    font-weight: var(--weight-medium);
    white-space: nowrap;
    cursor: pointer;
    transition:
      background-color var(--dur-fast) ease,
      opacity var(--dur-fast) ease,
      transform var(--spring-press-duration) var(--spring-press);
  }
  .text {
    overflow: hidden;
    text-overflow: ellipsis;
  }
  .action:active:not(:disabled) {
    transform: scale(0.96);
  }
  .action:disabled {
    opacity: 0.4;
    cursor: not-allowed;
  }
  .action:focus-visible {
    outline: var(--focus-ring-width) solid var(--focus-ring-color);
    outline-offset: var(--focus-ring-offset);
  }
  .action--ghost:hover:not(:disabled) {
    background: color-mix(in oklab, var(--neutral-10) 7%, transparent);
  }
  .action--danger {
    background: color-mix(in oklab, var(--red-solid) 12%, transparent);
    color: var(--red-9);
  }
  .action--danger:hover:not(:disabled) {
    background: color-mix(in oklab, var(--red-solid) 18%, transparent);
  }
  .action--primary {
    background: var(--accent-solid);
    color: var(--on-solid);
  }
  .action--primary:hover:not(:disabled) {
    background: var(--accent-solid-hover);
  }
</style>
