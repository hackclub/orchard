<script lang="ts">
  import { Dock } from '@orchardlabs/ui';
  import { dock } from '../demo';

  let { turn }: { turn: number } = $props();

  const items = dock.slice(0, 2).map((item) => ({ ...item, badge: undefined }));
  const busy = $derived(turn % 2 ? items[0].id : null);
</script>

<div class="w-full max-w-sm"><Dock label="Start something new" columns={2} {items} {busy} /></div>
