<script lang="ts">
  import { AvatarStack } from '@orchardlabs/ui';
  import { people } from '../demo';

  let { turn }: { turn: number } = $props();

  const shown = $derived(turn % 2 ? people.slice(1, 4) : people);
</script>

<AvatarStack people={shown} size={32} />
