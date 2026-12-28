<script lang="ts">
  import { IconButton, type Size } from '@orchardlabs/ui';
  import CopyIcon from './CopyIcon.svelte';
  import { createCopier } from './copy.svelte';

  let { text, label, size = 'sm' }: { text: string; label: string; size?: Size } = $props();

  const copier = createCopier();
  const name = $derived({ idle: label, copied: 'Copied', failed: 'Copy failed' }[copier.status]);
</script>

<span class="touch-hit flex">
  <IconButton icon={CopyIcon} label={name} {size} onclick={() => copier.copy(text)} />
</span>
