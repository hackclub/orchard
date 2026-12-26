<script lang="ts">
  import { Kbd, shortcutCaps } from '@orchardlabs/ui';
  import { onMount } from 'svelte';

  let search = $state(['⌘', 'K']);

  onMount(() => (search = shortcutCaps('mod+k')));
</script>

<p class="flex items-center gap-2 text-body text-muted">
  Press <Kbd keys={search} /> to search
</p>
