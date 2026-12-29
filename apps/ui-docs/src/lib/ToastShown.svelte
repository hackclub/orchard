<script lang="ts">
  import type { ToastColor } from '@orchardlabs/ui';
  import ToastItem from '@orchardlabs/ui/components/overlays/ToastItem.svelte';

  let {
    color,
    title,
    description,
    action,
    look
  }: {
    color: ToastColor;
    title: string;
    description?: string;
    action?: string;
    look: 'capsule' | 'tab' | 'light';
  } = $props();

  const still = { subscribe: () => () => {}, remove: () => {}, pause: () => {}, resume: () => {} };
  const id = $props.id();
  const height = $derived(40 + (description ? 28 : 0) + (action ? 42 : 0));
  let room = $state(350);
</script>

<div
  class="shown relative w-full"
  bind:clientWidth={room}
  style:height="{height}px"
  inert
  data-allow-clip
>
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
    {room}
  />
</div>
