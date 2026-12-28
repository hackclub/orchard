<script lang="ts">
	import type { Snippet } from 'svelte';

	let {
		gap = 'md',
		sticky = false,
		class: className = '',
		children
	}: {
		gap?: 'xs' | 'sm' | 'md' | 'lg' | 'xl';
		sticky?: boolean;
		class?: string;
		children: Snippet;
	} = $props();
</script>

<div class="stack stack--{gap} {className}" class:stack--sticky={sticky}>
	{@render children()}
</div>

<style>
	.stack {
		display: flex;
		flex-direction: column;
		min-width: 0;
	}
	.stack--xs {
		gap: var(--gap-related);
	}
	.stack--sm {
		gap: var(--gap-row);
	}
	.stack--md {
		gap: var(--gap-card);
	}
	.stack--lg {
		gap: var(--gap-group);
	}
	.stack--xl {
		gap: var(--space-10);
	}
	.stack--sticky {
		position: sticky;
		top: var(--space-6);
	}
</style>
