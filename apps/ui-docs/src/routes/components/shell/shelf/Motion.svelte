<script lang="ts">
  import { Shelf, type ShelfItem } from '@orchardlabs/ui';
  import { reef, templates } from '../samples';
  import Stage from '../Stage.svelte';

  let { turn }: { turn: number } = $props();

  const build = $derived<ShelfItem>({
    id: 'storefront',
    title: 'Storefront',
    subtitle: 'North Pier',
    href: '#storefront',
    background: reef,
    status: 'Building',
    tone: 'progress',
    progress: [0.3, 0.6, 0.9][turn % 3]
  });
</script>

<Stage width={560} height={312}
  ><div class="p-6"><Shelf title="Apps" items={[build, templates[0]]} columns={2} /></div></Stage
>
