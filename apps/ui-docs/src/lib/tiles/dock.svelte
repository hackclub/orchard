<script lang="ts">
  import { Dock } from '@orchardlabs/ui';
  import { dock } from '../../routes/components/activity/demo';

  const items = dock.slice(0, 2).map(({ id, label, icon, tone }) => ({ id, label, icon, tone }));
</script>

<div class="w-full"><Dock label="Start something new" columns={2} {items} /></div>
