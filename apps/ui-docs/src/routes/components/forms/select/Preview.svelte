<script lang="ts">
  import { Field, Select } from '@orchardlabs/ui';

  let city = $state('hel');
  const cities = [
    { value: 'hel', label: 'Helsinki' },
    { value: 'fra', label: 'Frankfurt' },
    { value: 'ash', label: 'Ashburn' }
  ];
</script>

<Field
  label="Location"
  hint="Closest to your customers"
  messageAlign="text"
  class="w-full max-w-xs"
>
  <Select bind:value={city} options={cities} />
</Field>
