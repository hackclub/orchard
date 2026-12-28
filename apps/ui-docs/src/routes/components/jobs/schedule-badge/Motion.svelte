<script lang="ts">
  import { ScheduleBadge } from '@orchardlabs/ui';

  let { turn }: { turn: number } = $props();
</script>

<div>
  <ScheduleBadge scheduleCron={turn % 2 ? '0 2 * * *' : '0 14 * * 5'} timeZone="UTC" />
</div>
