<script lang="ts">
  import { RecentBuilds } from '@orchardlabs/ui';
  import { builds } from '../demo';

  let { turn }: { turn: number } = $props();

  const all = builds();
  const shown = $derived(turn % 2 ? all : all.slice(0, 2));
</script>

<div class="w-full max-w-md"><RecentBuilds builds={shown} meta="Today" /></div>
