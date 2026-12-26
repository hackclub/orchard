<script lang="ts">
  import { IconButton, type Size } from '@orchardlabs/ui';
  import { Check, Copy } from 'lucide-svelte';

  let { text, label, size = 'sm' }: { text: string; label: string; size?: Size } = $props();

  let copied = $state(false);
  let timer: ReturnType<typeof setTimeout> | undefined;

  async function copy() {
    await navigator.clipboard.writeText(text);
    copied = true;
    clearTimeout(timer);
    timer = setTimeout(() => (copied = false), 1500);
  }
</script>

<IconButton icon={copied ? Check : Copy} label={copied ? 'Copied' : label} {size} onclick={copy} />
