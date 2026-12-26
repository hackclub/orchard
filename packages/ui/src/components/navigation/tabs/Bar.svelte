<script lang="ts" generics="T extends string">
  import { Tabs } from 'melt/builders';
  import type { TabsProps } from '../../../contracts';
  import { tabStop } from './select';

  let {
    tabs,
    value = $bindable(),
    label,
    onchange,
    icons = true,
    tab: face,
    class: className
  }: TabsProps<T> = $props();

  const builder = new Tabs<string>({
    value: () => value || tabStop(tabs) || '',
    onValueChange: (next) => {
      if (tabs.find((item) => item.id === next)?.disabled) return;
      value = next as T;
      onchange?.(next as T);
    },
    loop: true
  });
</script>

<nav class={['ui-tabs', className]} aria-label={label} {...builder.triggerList}>
  {#each tabs as item (item.id)}
    <button
      class="ui-tab"
      class:ui-tab--disabled={item.disabled}
      aria-disabled={item.disabled ? true : undefined}
      title={item.tooltip}
      {...builder.getTrigger(item.id)}
    >
      {#if face}
        {@render face(item, value === item.id)}
      {:else}
        {#if icons && item.icon}
          {@const Icon = item.icon}
          <Icon size={14} />
        {/if}
        <span>{item.label}</span>
      {/if}
    </button>
  {/each}
</nav>

<style>
  .ui-tabs {
    display: flex;
    align-items: center;
    gap: 0.25rem;
    padding: 0.25rem;
    border-radius: calc(var(--radius-md) * var(--corner-scale));
    corner-shape: var(--corner);
    background-color: var(--control-bg);
    width: fit-content;
    max-width: 100%;
    overflow-x: auto;
  }

  .ui-tab {
    display: inline-flex;
    align-items: center;
    gap: 0.5rem;
    padding: 0.5rem 0.75rem;
    border: 1px solid transparent;
    border-radius: calc(var(--radius-sm) * var(--corner-scale));
    corner-shape: var(--corner);
    background-color: transparent;
    color: var(--surface-muted);
    font-size: var(--text-footnote);
    line-height: var(--lh-footnote);
    font-weight: 600;
    white-space: nowrap;
    cursor: pointer;
    transition:
      background-color var(--dur-fast) ease,
      border-color var(--dur-fast) ease,
      color var(--dur-fast) ease,
      box-shadow var(--dur-fast) ease;
  }

  .ui-tab:hover,
  .ui-tab:focus-visible {
    background-color: var(--control-hover-bg);
    color: var(--center-channel-color);
  }

  .ui-tab:focus-visible {
    outline: var(--focus-ring-width) solid var(--focus-ring-color);
    outline-offset: var(--focus-ring-offset);
  }

  .ui-tab:global([data-active]) {
    background-color: var(--surface-bg);
    border-color: var(--surface-border);
    color: var(--center-channel-color);
    box-shadow: var(--elev-2);
  }
  .ui-tab--disabled,
  .ui-tab--disabled:hover {
    color: var(--text-faint);
    cursor: not-allowed;
  }
</style>
