<script lang="ts">
  import { SearchField } from '@orchardlabs/ui';

  let { turn }: { turn: number } = $props();

  const query = $derived(turn % 2 ? 'storefront' : '');
</script>

<div class="w-full max-w-60">
  <SearchField value={query} placeholder="Search apps" shortcut="/" />
</div>
