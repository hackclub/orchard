<script lang="ts">
  import { Card, SettingRow, SettingsList, Stepper, Switch } from '@orchardlabs/ui';

  let replicas = $state(2);
  let sleep = $state(true);
</script>

<div class="w-full max-w-72">
  <Card title="Scaling"
    ><SettingsList label="Scaling">
      <SettingRow label="Replicas"><Stepper label="Replicas" bind:value={replicas} /></SettingRow>
      <SettingRow label="Sleep when idle"
        ><Switch label="Sleep when idle" bind:checked={sleep} /></SettingRow
      >
    </SettingsList></Card
  >
</div>
