<script lang="ts">
  import { Kbd, shortcutCaps } from '@orchardlabs/ui';
  import { onMount } from 'svelte';

  let search = $state<string[]>();

  onMount(() => (search = shortcutCaps('mod+k')));
</script>

<p class="grid grid-cols-[auto_4rem_auto] items-center gap-2 text-body text-muted">
  Press <Kbd keys={search ?? ['⌘', 'K']} class="justify-center {search ? '' : 'invisible'}" /> to search
</p>
