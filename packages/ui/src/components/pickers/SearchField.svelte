<script lang="ts">
  import Icon from '../icons/Icon.svelte';
  import '../forms/internal/controls.css';
  import { Search, X } from '@lucide/svelte';
  import Spinner from '../content/Spinner.svelte';
  import { isTextField, matchesShortcut, typesText } from '../overlays/keys';
  import { arrive, depart, lift } from '../../motion/index';
  import type { SearchFieldProps } from './types';

  let {
    value = $bindable(''),
    placeholder = 'Search',
    label = undefined,
    shortcut = undefined,
    size = 'md',
    loading = false,
    disabled = false,
    class: className = '',
    ...rest
  }: SearchFieldProps = $props();

  let input = $state<HTMLInputElement>();

  function onkeydown(e: KeyboardEvent) {
    if (!shortcut || !input || disabled || !matchesShortcut(e, shortcut)) return;
    if (typesText(shortcut) && isTextField(e.target)) return;
    e.preventDefault();
    input.focus();
    input.select();
  }

  function clear() {
    value = '';
    input?.focus();
  }
</script>

<svelte:window {onkeydown} />

<label
  class="search ui-textbox ui-control ui-control--{size} search--{size} {className}"
  class:search--disabled={disabled}
  data-disabled={disabled || undefined}
  data-text-edge="{size}-lead"
>
  <span class="icon" aria-hidden="true"><Icon icon={Search} text="body" /></span>
  <input
    bind:this={input}
    type="search"
    class="field"
    {placeholder}
    {disabled}
    bind:value
    onkeydown={(e) => {
      if (e.key === 'Escape') input?.blur();
    }}
    aria-label={label ?? placeholder}
    aria-busy={loading || undefined}
    {...rest}
  />
  {#if loading}
    <span class="end busy" in:arrive={{ change: 'content' }} out:depart={{ change: 'content' }}
      ><Spinner size={16} /></span
    >
  {:else if value && !disabled}
    <span class="end" in:arrive={{ change: 'content' }} out:depart={{ change: 'content' }}>
      <button
        type="button"
        class="ui-inset"
        aria-label="Clear search"
        onclick={clear}
        data-lift="control"
        {@attach lift('control')}
      >
        <Icon icon={X} text="micro" />
      </button>
    </span>
  {:else if shortcut}
    <kbd class="end kbd" in:arrive={{ change: 'content' }} out:depart={{ change: 'content' }}
      >{shortcut}</kbd
    >
  {/if}
</label>

<style>
  .search {
    --ctl-radius: var(--radius-pill);
    --ctl-corner: var(--corner-capsule);
    --ctl-corner-scale: 1;
    position: relative;
    display: flex;
    align-items: center;
    gap: var(--ctl-gap);
    min-width: 0;
    height: var(--ctl-h);
    padding: 0 var(--space-1) 0 var(--ctl-pad-icon);
    cursor: text;
  }
  .icon {
    display: flex;
    flex-shrink: 0;
    color: var(--text-muted);
  }
  .field {
    flex: 1;
    min-width: 0;
    height: 100%;
    padding: 0;
    border: none;
    background: none;
    color: var(--text-default);
    font: inherit;
    font-variation-settings: 'ROND' var(--rond);
    font-size: var(--ctl-text);
    line-height: var(--ctl-lh);
    text-overflow: ellipsis;
    outline: none;
    appearance: none;
  }
  .field:focus {
    outline: var(--focus-ring-width) solid transparent;
  }
  .field::placeholder {
    color: var(--text-muted);
  }
  .field::-webkit-search-cancel-button {
    appearance: none;
  }
  .search--disabled,
  .search--disabled .field {
    cursor: not-allowed;
  }
  .end {
    display: flex;
    flex-shrink: 0;
  }
  .busy {
    margin-right: var(--space-1);
    color: var(--text-muted);
  }
  .kbd {
    align-items: center;
    justify-content: center;
    min-width: 1.25rem;
    height: 1.25rem;
    margin-right: calc((var(--ctl-h) - 1.25rem) / 2 - var(--space-1));
    padding: 0 0.375rem;
    border-radius: var(--radius-mark);
    corner-shape: var(--corner-capsule);
    background: var(--bg-surface);
    box-shadow: var(--shadow-raised);
    color: var(--text-muted);
    font-family: inherit;
    font-size: var(--text-caption);
    line-height: 1;
    font-weight: var(--weight-medium);
  }
  @media not ((hover: hover) and (pointer: fine)) {
    .kbd {
      display: none;
    }
  }
</style>
