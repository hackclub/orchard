<script lang="ts">
  import { IconButton, type Size } from '@orchardlabs/ui';
  import { Check, Copy, X } from 'lucide-svelte';

  let { text, label, size = 'sm' }: { text: string; label: string; size?: Size } = $props();

  const STATES = {
    idle: { icon: Copy },
    copied: { icon: Check, label: 'Copied' },
    failed: { icon: X, label: 'Copy failed' }
  };

  let status = $state<keyof typeof STATES>('idle');
  let timer: ReturnType<typeof setTimeout> | undefined;

  async function copy() {
    try {
      await navigator.clipboard.writeText(text);
      status = 'copied';
    } catch {
      status = 'failed';
    }
    clearTimeout(timer);
    timer = setTimeout(() => (status = 'idle'), status === 'copied' ? 1500 : 4000);
  }

  const shown = $derived({ label, ...STATES[status] });
</script>

<span class="touch-hit flex">
  <IconButton icon={shown.icon} label={shown.label} {size} onclick={copy} />
</span>
