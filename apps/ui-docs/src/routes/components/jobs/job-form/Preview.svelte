<script lang="ts">
  import { JobForm } from '@orchardlabs/ui';
  import { DEPLOYMENTS, drafts } from '../demo';
</script>

<div class="w-full max-w-xl">
  <JobForm name="weekly-digest" steps={drafts()} deployments={DEPLOYMENTS} />
</div>
