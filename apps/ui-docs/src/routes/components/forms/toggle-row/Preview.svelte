<script lang="ts">
  import { Card, ToggleRow } from '@orchardlabs/ui';

  let previews = $state(true);
  let sleep = $state(false);
</script>

<div class="w-full max-w-sm">
  <Card padding="sm">
    <div class="grid gap-3">
      <ToggleRow
        bind:checked={previews}
        label="Preview deployments"
        hint="One for each pull request"
      />
      <ToggleRow bind:checked={sleep} label="Sleep when idle" hint="Wakes on the next request" />
    </div>
  </Card>
</div>
