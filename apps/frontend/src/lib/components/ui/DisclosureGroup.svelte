<script lang="ts">
	import type { Snippet } from 'svelte';

	let { children }: { children: Snippet } = $props();
</script>

<div class="group">{@render children()}</div>

<style>
	.group {
		display: flex;
		flex-direction: column;
	}
	.group > :global(*) {
		padding-top: var(--space-2);
		border-top: 1px solid var(--border-default);
	}
	.group > :global(* + *) {
		margin-top: var(--space-2);
	}
</style>
