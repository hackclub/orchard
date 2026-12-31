<script lang="ts">
  import type { Snippet } from 'svelte';
  import { holdIcons } from './icon';

  let { size, children }: { size: number; children: Snippet } = $props();

  holdIcons(() => size);
</script>

{@render children()}
