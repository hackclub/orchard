<script lang="ts">
  import type { IconComponent } from '../../contracts';
  import IconButton from '../forms/IconButton.svelte';

  let {
    icon,
    label,
    pressed,
    disabled = false,
    onclick
  }: {
    icon: IconComponent;
    label: string;
    pressed: boolean;
    disabled?: boolean;
    onclick: () => void;
  } = $props();
</script>

<span class="toggle"
  ><IconButton {icon} {label} {disabled} size="sm" aria-pressed={pressed} {onclick} /></span
>

<style>
  .toggle {
    display: flex;
    flex-shrink: 0;
  }
  .toggle :global(.button[aria-pressed='true']) {
    background-color: color-mix(in oklab, var(--ink) 9%, transparent);
    color: var(--text-default);
  }
</style>
