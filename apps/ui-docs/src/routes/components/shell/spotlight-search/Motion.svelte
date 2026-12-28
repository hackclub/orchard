<script lang="ts">
  import { SpotlightSearch } from '@orchardlabs/ui';
  import { things } from '../samples';

  let { turn }: { turn: number } = $props();

  $effect(() => {
    if (!turn) return;
    document.querySelector<HTMLInputElement>('input[placeholder="Search apps"]')?.focus();
  });
</script>

<div class="w-full"><SpotlightSearch items={things} placeholder="Search apps" shortcut="" /></div>
