<script lang="ts">
  import { StepPipeline, StepLogs } from '@orchardlabs/ui';
  import { ran } from '../demo';
</script>

<div class="w-full max-w-md">
  <StepPipeline steps={ran(['succeeded', 'running', 'pending']).slice(0, 2)} />
</div>
