<script lang="ts">
	import type { Snippet } from 'svelte';
	import { MenuLabel } from '@orchardlabs/ui';

	let { children }: { children: Snippet } = $props();
</script>

<MenuLabel>{@render children()}</MenuLabel>
