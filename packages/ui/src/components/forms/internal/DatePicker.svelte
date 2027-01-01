<script lang="ts">
  import Icon from '../../icons/Icon.svelte';
  import { Calendar } from '@lucide/svelte';
  import { lift } from '../../../motion/index';
  import Popover from '../../overlays/Popover.svelte';
  import DatePanel from './DatePanel.svelte';

  let {
    field,
    timed,
    disabled = false,
    open = $bindable(false)
  }: {
    field: HTMLInputElement | null;
    timed: boolean;
    disabled?: boolean;
    open?: boolean;
  } = $props();

  let typing = false;

  $effect.pre(() => {
    if (open) typing = document.activeElement === field;
  });

  function returned() {
    if (!typing || open) return;
    typing = false;
    field?.focus();
  }
</script>

<span class="trigger">
  <Popover label="Calendar" placement="bottom-end" bind:open>
    {#snippet trigger(props)}
      <button
        {...props}
        type="button"
        class="ui-inset"
        aria-label="Open calendar"
        {disabled}
        onfocus={returned}
        {@attach lift('control')}><Icon icon={Calendar} text="micro" /></button
      >
    {/snippet}
    {#snippet children({ close })}
      {#if open && field}<DatePanel
          {field}
          {timed}
          onclose={() => {
            close();
            field.focus();
          }}
        />{/if}
    {/snippet}
  </Popover>
</span>

<style>
  .trigger {
    position: absolute;
    top: var(--space-1);
    right: var(--space-1);
    display: none;
  }
  @media (pointer: fine) {
    .trigger {
      display: block;
    }
  }
</style>
