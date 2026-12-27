<script lang="ts">
  import { Dock } from '@orchardlabs/ui';
  import { dock } from '../demo';

  const items = dock.slice(0, 2).map((item) => ({ ...item, badge: undefined }));
</script>

<div class="w-full max-w-sm"><Dock label="Start something new" columns={2} {items} /></div>
