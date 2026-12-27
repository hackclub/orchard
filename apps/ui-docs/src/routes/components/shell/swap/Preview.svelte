<script lang="ts">
  import { Button, Swap } from '@orchardlabs/ui';

  let on = $state(true);
</script>

<div class="grid w-full justify-items-center gap-4">
  <Swap key={on}><p class="text-title-3">{on ? 'Running' : 'Stopped'}</p></Swap><Button
    size="sm"
    onclick={() => (on = !on)}>{on ? 'Stop' : 'Start'}</Button
  >
</div>
