<script lang="ts">
	import type { Snippet } from 'svelte';

	let { label, parts }: { label: string; parts: Snippet[] } = $props();
</script>

<div class="ui-control-group" role="group" aria-label={label}>
	{#each parts as part, i (i)}
		{#if i > 0}<span class="sep" aria-hidden="true"></span>{/if}
		<span class="part">{@render part()}</span>
	{/each}
</div>

<style>
	.ui-control-group {
		display: inline-flex;
		align-items: center;
		flex-shrink: 0;
		height: var(--control-md);
		padding: 2px;
		border-radius: calc(var(--radius-control) * var(--corner-scale));
		corner-shape: var(--corner);
		background: var(--bg-active);
	}
	.part {
		display: inline-flex;
		align-items: center;
		gap: var(--space-1);
		min-width: 0;
	}
	.sep {
		flex-shrink: 0;
		width: 1px;
		height: 1rem;
		margin-inline: var(--space-1);
		background: var(--border-strong);
	}
	.ui-control-group :global(:is(.button, .trigger)) {
		border-radius: calc(var(--radius-control-sm) * var(--corner-scale));
		corner-shape: var(--corner);
	}
</style>
