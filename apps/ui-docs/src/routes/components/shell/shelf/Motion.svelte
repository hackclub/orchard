<script lang="ts">
  import { Shelf, type ShelfItem } from '@orchardlabs/ui';
  import { templates } from '../samples';
  import Stage from '../Stage.svelte';

  let { turn }: { turn: number } = $props();

  const items = $derived.by<ShelfItem[]>(() => {
    if (turn % 4 === 0) return templates;
    const progress = [0.3, 0.6, 0.9][(turn % 4) - 1];
    const [first, ...rest] = templates;
    return [{ ...first, status: 'Deploying', tone: 'progress', progress }, ...rest];
  });
</script>

<Stage width={560} height={352}
  ><div class="p-6"><Shelf title="Templates" {items} columns={2} /></div></Stage
>
