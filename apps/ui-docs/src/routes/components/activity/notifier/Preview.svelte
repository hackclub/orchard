<script lang="ts">
  import { Notifier } from '@orchardlabs/ui';
  import { building, failed } from '../demo';
</script>

<div class="grid w-full grid-cols-1 justify-items-center gap-3">
  <Notifier inline activities={[building]} />
  <Notifier inline activities={[failed]} />
</div>
