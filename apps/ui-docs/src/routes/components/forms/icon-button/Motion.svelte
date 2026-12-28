<script lang="ts">
  import { IconButton } from '@orchardlabs/ui';
  import { Play, SkipBack, SkipForward } from 'lucide-svelte';

  let { turn }: { turn: number } = $props();
</script>

<div class="flex items-center gap-2">
  <IconButton icon={SkipBack} label="Previous build" />
  <IconButton
    variant="secondary"
    size="lg"
    icon={Play}
    label="Play replay"
    loading={turn % 2 === 1}
  />
  <IconButton icon={SkipForward} label="Next build" />
</div>
