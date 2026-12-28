<script lang="ts">
  import { RemoteImg } from '@orchardlabs/ui';
  import { cover } from '../../lists/art';
  import { dusk, reef } from '../samples';

  let { turn }: { turn: number } = $props();

  const PICTURES = [cover, reef, dusk];
  const src = $derived(turn ? `${PICTURES[turn % PICTURES.length]}#${turn}` : cover);
</script>

{#key src}
  <RemoteImg {src} class="h-28 w-full rounded-card object-cover" />
{/key}
