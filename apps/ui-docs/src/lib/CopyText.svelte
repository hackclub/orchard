<script lang="ts">
  import { Button } from '@orchardlabs/ui';
  import CopyIcon from './CopyIcon.svelte';
  import { createCopier, type CopyStatus } from './copy.svelte';

  let { text, label }: { text: string; label: string } = $props();

  const copier = createCopier();
  const words = $derived<[CopyStatus, string][]>([
    ['idle', label],
    ['copied', 'Copied'],
    ['failed', 'Copy failed']
  ]);
</script>

<Button icon={CopyIcon} onclick={() => copier.copy(text)}>
  <span class="words">
    {#each words as [status, word] (status)}
      <span data-on={copier.status === status || undefined}>{word}</span>
    {/each}
  </span>
</Button>

<style>
  .words {
    display: grid;
  }
  .words > span {
    grid-area: 1 / 1;
    visibility: hidden;
    opacity: 0;
    transition: opacity var(--fade-in) var(--curve-out);
  }
  .words > span[data-on] {
    visibility: visible;
    opacity: 1;
  }
</style>
