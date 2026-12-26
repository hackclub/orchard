<script lang="ts">
	import Badge from '@orchardlabs/ui/components/content/Badge.svelte';
	import type { BadgeProps } from '@orchardlabs/ui/contracts';

	let props: BadgeProps = $props();
</script>

<Badge {...props} />
