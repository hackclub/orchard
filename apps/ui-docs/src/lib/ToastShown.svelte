<script lang="ts">
  import type { ToastColor } from '@orchardlabs/ui';
  import ToastItem from '@orchardlabs/ui/components/overlays/ToastItem.svelte';

  let {
    color,
    title,
    description,
    look,
    loose = false
  }: {
    color: ToastColor;
    title: string;
    description?: string;
    look: 'capsule' | 'tab' | 'light';
    loose?: boolean;
  } = $props();

  const still = { subscribe: () => () => {}, remove: () => {}, pause: () => {}, resume: () => {} };
  const id = $props.id();
</script>

<div class="shown flex w-full justify-start" class:loose inert data-allow-clip>
  <ToastItem
    toast={{ id, color, title, description, duration: 0 }}
    store={still}
    {look}
    expand="bottom"
    align="left"
    stackHovered={false}
  />
</div>

<style>
  .shown {
    overflow: clip;
    overflow-clip-margin: 1.25rem;
  }
  .shown.loose {
    overflow: visible;
  }
</style>
