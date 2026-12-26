<script lang="ts">
  import { Input } from '@orchardlabs/ui';

  let domain = $state('storefront');
</script>

<div class="w-full max-w-xs">
  <Input label="Domain" bind:value={domain} suffix=".example.com" />
</div>
