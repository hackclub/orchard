<script lang="ts">
  import { SettingRow, Switch } from '@orchardlabs/ui';

  let checked = $state(true);
</script>

<div class="w-full max-w-72">
  <SettingRow label="Sleep when idle" hint="The first visit takes 5 seconds">
    <Switch label="Sleep when idle" bind:checked />
  </SettingRow>
</div>
