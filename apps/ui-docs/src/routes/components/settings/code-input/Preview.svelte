<script lang="ts">
  import { CodeInput } from '@orchardlabs/ui';

  let code = $state('482');
</script>

<div class="w-full max-w-72"><CodeInput bind:value={code} /></div>
