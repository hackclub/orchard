<script lang="ts">
  import '../forms/internal/controls.css';
  import { untrack } from 'svelte';
  import { lift } from '../../motion/index';
  import { useField } from '../forms/internal/field.svelte';
  import Popover from '../overlays/Popover.svelte';
  import { normalizeHex } from './color-space';
  import ColorPanel from './ColorPanel.svelte';
  import { rememberColor } from './recent-colors.svelte';
  import type { ColorPickerProps } from './types';

  const TOKENS = [
    { value: 'var(--accent)', label: 'Accent' },
    { value: 'var(--red-solid)', label: 'Red' },
    { value: 'var(--amber-solid)', label: 'Amber' },
    { value: 'var(--green-solid)', label: 'Green' },
    { value: 'var(--blue-solid)', label: 'Blue' },
    { value: 'var(--text-default)', label: 'Text' },
    { value: 'var(--bg-app)', label: 'Background' }
  ];

  let {
    value = $bindable('#000000'),
    format = $bindable('rgb'),
    open = $bindable(false),
    label,
    alpha = false,
    against = undefined,
    againstRole = 'background',
    contrastTarget = 4.5,
    swatches = TOKENS,
    recentKey = 'orchard-ui:recent-colors',
    inline = false,
    size = 'md',
    placement = 'bottom-start',
    disabled = false,
    id = undefined,
    name = undefined,
    trigger: custom = undefined,
    onchange = undefined
  }: ColorPickerProps = $props();

  const field = useField(
    () => id,
    () => true
  );
  let started = $state(untrack(() => open));
  let changed = false;

  $effect.pre(() => {
    if (open) started = true;
  });

  $effect(() => {
    if (open) return remember;
  });

  const early = (props: Record<string, unknown>) => ({
    ...props,
    onpointerenter: () => (started = true),
    onfocus: () => (started = true)
  });

  function remember() {
    const kept = untrack(() => normalizeHex(value, true));
    if (changed && recentKey && kept) rememberColor(recentKey, kept);
    changed = false;
  }

  function pick(next: string) {
    changed = true;
    value = next;
    onchange?.(next);
  }
</script>

{#snippet panel()}
  <ColorPanel
    {value}
    bind:format
    {label}
    {alpha}
    {against}
    {againstRole}
    {contrastTarget}
    {swatches}
    {recentKey}
    {disabled}
    shown={inline || open}
    onpick={pick}
  />
{/snippet}

{#if name}<input type="hidden" {name} {value} {disabled} />{/if}
{#if inline}
  <div
    class="inline"
    role="group"
    aria-label={label}
    onfocusout={(event) => {
      if (!event.currentTarget.contains(event.relatedTarget as Node | null)) remember();
    }}
  >
    {@render panel()}
  </div>
{:else}
  <Popover {label} {placement} bind:open class="ui-color-popover">
    {#snippet trigger(props, shown)}
      {#if custom}
        {@render custom(early(props), shown)}
      {:else}
        <button
          {...early(props)}
          type="button"
          id={field.id}
          class="well ui-control ui-control--{size}"
          aria-label="{label}, {value}"
          aria-describedby={field.describedby}
          style:--color={value}
          {disabled}
          {@attach lift('control')}
        ></button>
      {/if}
    {/snippet}
    {#snippet children()}
      {#if started}<div class="float">{@render panel()}</div>{/if}
    {/snippet}
  </Popover>
{/if}

<style>
  .inline {
    width: 100%;
    max-width: 20rem;
    min-width: 0;
  }
  .float {
    --area-r: calc(var(--radius-panel) - var(--space-2));
    width: 17.5rem;
    max-width: 100%;
    padding: var(--space-1);
  }
  @media (width < 48rem) {
    .float {
      width: 100%;
    }
  }
  .well {
    flex-shrink: 0;
    width: var(--ctl-h);
    height: var(--ctl-h);
    padding: 0;
    border: none;
    border-radius: var(--ctl-r);
    corner-shape: var(--corner-capsule);
    background:
      linear-gradient(var(--color), var(--color)),
      repeating-conic-gradient(#b5b5b5 0 25%, #fff 0 50%) 0 0 / 0.5rem 0.5rem;
    box-shadow:
      inset 0 0 0 1px var(--rule-strong),
      var(--elev-1);
    cursor: pointer;
  }
  .well:disabled {
    cursor: not-allowed;
    opacity: 0.5;
  }
  @media (pointer: coarse) {
    .well {
      position: relative;
    }
    .well::before {
      content: '';
      position: absolute;
      inset: calc((var(--ctl-h) - 2.75rem) / 2);
    }
  }
</style>
