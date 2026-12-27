<script lang="ts">
  import { LiveIsland } from '@orchardlabs/ui';
  import { building, failed } from '../demo';
</script>

<div class="grid w-full grid-cols-1 justify-items-center gap-3">
  <LiveIsland inline activities={[building]} />
  <LiveIsland inline activities={[failed]} />
</div>
