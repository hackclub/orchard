<script lang="ts">
  import { SwatchPicker } from '@orchardlabs/ui';

  const colors = [
    { value: 'red', label: 'Red', fill: 'var(--status-error-solid)' },
    { value: 'amber', label: 'Amber', fill: 'var(--status-warning-solid)' },
    { value: 'green', label: 'Green', fill: 'var(--status-success-solid)' },
    { value: 'blue', label: 'Blue', fill: 'var(--status-info-solid)' }
  ];
  let color = $state('green');
</script>

<SwatchPicker label="Accent" options={colors} bind:value={color} />
