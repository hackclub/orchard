<script lang="ts">
  import { Field, Select } from '@orchardlabs/ui';

  let city = $state('hel');
</script>

<Field label="Location" hint="Closest to your customers" class="w-full max-w-xs">
  <Select bind:value={city}>
    <option value="hel">Helsinki</option>
    <option value="fra">Frankfurt</option>
    <option value="ash">Ashburn</option>
  </Select>
</Field>
