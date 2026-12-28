<script lang="ts">
  import { Ring } from '@orchardlabs/ui';

  let { turn }: { turn: number } = $props();

  const memory = $derived([3.1, 6.4, 1.2][turn % 3]);
  const storage = $derived([46, 18, 40][turn % 3]);
</script>

<div class="flex flex-wrap justify-center gap-8">
  <Ring value={memory} max={8} label="Memory" detail="{memory} of 8 GB" />
  <Ring value={storage} max={50} tone="auto" label="Storage" detail="{storage} of 50 GB" />
</div>
