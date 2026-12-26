<script lang="ts">
  import { Field, Switch } from '@orchardlabs/ui';

  let backups = $state(true);
</script>

<Field layout="row" label="Nightly backups" class="w-full max-w-64">
  <Switch bind:checked={backups} />
</Field>
