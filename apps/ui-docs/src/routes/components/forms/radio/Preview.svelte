<script lang="ts">
  import { Radio } from '@orchardlabs/ui';

  let schedule = $state('nightly');
</script>

<Radio
  label="Backup schedule"
  bind:value={schedule}
  options={[
    { value: 'hourly', label: 'Every hour', description: 'Kept for a day' },
    { value: 'nightly', label: 'Every night', description: 'Kept for a month' },
    { value: 'off', label: 'Off', description: 'Only when you start one' }
  ]}
/>
