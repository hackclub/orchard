<script lang="ts">
  import { Button } from '@orchardlabs/ui';
  import { Check, Copy, X } from 'lucide-svelte';

  let { text, label }: { text: string; label: string } = $props();

  let status = $state<'idle' | 'copied' | 'failed'>('idle');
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
</script>

<Button icon={status === 'copied' ? Check : status === 'failed' ? X : Copy} onclick={copy}>
  {status === 'copied' ? 'Copied' : status === 'failed' ? 'Copy failed' : label}
</Button>
