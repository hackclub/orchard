<script lang="ts">
	import EmptyState from '@orchardlabs/ui/components/content/EmptyState.svelte';
	import type { EmptyStateProps } from '@orchardlabs/ui/contracts';

	let props: EmptyStateProps = $props();
</script>

<EmptyState {...props} />
