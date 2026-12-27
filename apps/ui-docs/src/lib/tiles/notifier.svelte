<script lang="ts">
  import { Notifier } from '@orchardlabs/ui';
  import { building, failed } from '../../routes/components/activity/demo';

  const short = { ...failed, message: undefined };
</script>

<div class="grid w-full grid-cols-1 justify-items-center gap-3">
  <Notifier inline activities={[building]} />
  <Notifier inline activities={[short]} />
</div>
