<script lang="ts">
  import { RecentBuilds } from '@orchardlabs/ui';
  import { builds } from '../demo';

  const all = builds();
</script>

<div class="w-full max-w-md"><RecentBuilds builds={all.slice(0, 2)} meta="Today" /></div>
