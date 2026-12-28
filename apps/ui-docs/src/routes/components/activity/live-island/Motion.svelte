<script lang="ts">
  import { onDestroy, untrack } from 'svelte';
  import { Button, LiveIsland } from '@orchardlabs/ui';
  import { Pause, Play as PlayIcon } from 'lucide-svelte';
  import { Play } from '../play.svelte';

  let { turn }: { turn: number } = $props();

  const play = new Play();
  play.first();
  const labels = { success: 'Deployed' };
  let paused = $state(false);
  let open = $state(true);

  $effect(() => {
    void turn;
    untrack(() => {
      paused = false;
      play.loop();
    });
  });

  function toggle() {
    paused = !paused;
    if (paused) play.stop();
    else play.loop();
  }

  onDestroy(play.stop);
</script>

<div class="grid w-full gap-8">
  <div class="grid w-full grid-cols-1 items-start gap-6 md:grid-cols-2">
    <LiveIsland inline {labels} activities={play.activities} />
    <LiveIsland inline bind:open {labels} activities={play.activities} />
  </div>
  <div class="flex justify-center">
    <Button size="sm" icon={paused ? PlayIcon : Pause} onclick={toggle}
      >{paused ? 'Play' : 'Pause'}</Button
    >
  </div>
</div>
