<script lang="ts">
  import type { ToastColor } from '@orchardlabs/ui';
  import ToastItem from '@orchardlabs/ui/components/overlays/ToastItem.svelte';

  let {
    color,
    title,
    description,
    action,
    look,
    loose = false
  }: {
    color: ToastColor;
    title: string;
    description?: string;
    action?: string;
    look: 'capsule' | 'tab' | 'light';
    loose?: boolean;
  } = $props();

  const still = { subscribe: () => () => {}, remove: () => {}, pause: () => {}, resume: () => {} };
  const id = $props.id();
  let height = $state(40);
</script>

<div class="shown relative w-full" class:loose style:height="{height}px" inert data-allow-clip>
  <ToastItem
    toast={{
      id,
      color,
      title,
      description,
      action: action ? { label: action, onClick: () => {} } : undefined,
      duration: 0
    }}
    store={still}
    {look}
    expand="bottom"
    align="left"
    stackHovered={false}
    settled
    onheight={(next) => (height = next)}
  />
</div>

<style>
  .shown {
    overflow: clip;
    overflow-clip-margin: 1.5rem;
  }
  .shown.loose {
    overflow: visible;
  }
</style>
