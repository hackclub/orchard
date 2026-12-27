<script lang="ts">
  import { StepDots } from '@orchardlabs/ui';
</script>

<StepDots
  steps={[
    { name: 'render', status: 'succeeded' },
    { name: 'send', status: 'running' },
    { name: 'notify', status: 'pending' }
  ]}
/>
