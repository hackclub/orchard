<script lang="ts">
  import { Button } from '@orchardlabs/ui';
  import { Rocket } from 'lucide-svelte';

  let deploying = $state(false);

  function deploy() {
    deploying = true;
    setTimeout(() => (deploying = false), 1600);
  }
</script>

<div class="flex flex-wrap justify-center gap-2">
  <Button>Cancel</Button>
  <Button variant="primary" icon={Rocket} loading={deploying} onclick={deploy}>Deploy app</Button>
</div>
