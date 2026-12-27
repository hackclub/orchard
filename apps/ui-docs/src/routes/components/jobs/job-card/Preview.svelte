<script lang="ts">
  import { JobCard } from '@orchardlabs/ui';
  import { job } from '../demo';

  const noop = () => {};
</script>

<div class="w-full">
  <JobCard job={job()} href="/screens/job" onrun={noop} ontogglepause={noop} ondelete={noop} />
</div>
