<script lang="ts">
  import { JobForm } from '@orchardlabs/ui';
  import { DEPLOYMENTS, drafts } from '../../routes/components/jobs/demo';
</script>

<div class="h-48 w-full overflow-clip" data-allow-clip>
  <div class="mx-auto w-full max-w-xl" style:zoom="0.6">
    <JobForm name="weekly-digest" steps={drafts()} deployments={DEPLOYMENTS} />
  </div>
</div>
