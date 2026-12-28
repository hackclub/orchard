<script lang="ts">
  import { Input } from '@orchardlabs/ui';

  let { turn }: { turn: number } = $props();

  const bad = $derived(turn % 2 === 1);
</script>

<div class="w-full max-w-xs">
  <Input
    label="Domain"
    value={bad ? 'My Storefront' : 'storefront'}
    error={bad}
    suffix=".example.com"
  />
</div>
