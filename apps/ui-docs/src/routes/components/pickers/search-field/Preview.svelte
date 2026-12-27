<script lang="ts">
  import { SearchField } from '@orchardlabs/ui';

  let query = $state('');
</script>

<div class="w-full max-w-60">
  <SearchField bind:value={query} placeholder="Search apps" shortcut="/" />
</div>
