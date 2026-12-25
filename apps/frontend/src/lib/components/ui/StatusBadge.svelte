<script lang="ts">
	import StatusBadge from '@orchardlabs/ui/components/content/StatusBadge.svelte';
	import type { StatusBadgeProps } from '@orchardlabs/ui/contracts';

	let props: StatusBadgeProps = $props();
</script>

<StatusBadge {...props} />
