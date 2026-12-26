<script lang="ts">
  import { Checkbox } from '@orchardlabs/ui';

  let chosen = $state({ Production: true, Staging: true, Previews: false });

  const picked = $derived(Object.values(chosen).filter(Boolean).length);

  function setAll(on: boolean) {
    chosen = { Production: on, Staging: on, Previews: on };
  }
</script>

<div class="grid gap-3">
  <Checkbox
    label="All environments"
    checked={picked === 3}
    indeterminate={picked > 0 && picked < 3}
    onchange={setAll}
  />
  <div class="grid gap-3 pl-7">
    <Checkbox label="Production" bind:checked={chosen.Production} />
    <Checkbox label="Staging" bind:checked={chosen.Staging} />
    <Checkbox label="Previews" bind:checked={chosen.Previews} />
  </div>
</div>
