<script lang="ts">
  import { IconButton } from '@orchardlabs/ui';
  import { Pause, Play, SkipBack, SkipForward } from 'lucide-svelte';

  let playing = $state(false);
</script>

<div class="flex items-center gap-2">
  <IconButton icon={SkipBack} label="Previous build" />
  <IconButton
    variant="secondary"
    size="lg"
    icon={playing ? Pause : Play}
    label={playing ? 'Pause replay' : 'Play replay'}
    onclick={() => (playing = !playing)}
  />
  <IconButton icon={SkipForward} label="Next build" />
</div>
