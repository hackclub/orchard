<script lang="ts">
  import { AvatarStack } from '@orchardlabs/ui';
  import { people } from '../demo';
  import { play } from '$lib/replay';

  let { run }: { run: number } = $props();
  let shown = $state(people);

  $effect(() => {
    void run;
    return play([
      () => (shown = people.slice(0, 2)),
      () => (shown = people.slice(0, 4)),
      () => (shown = people)
    ]);
  });
</script>

<AvatarStack people={shown} size={32} />
