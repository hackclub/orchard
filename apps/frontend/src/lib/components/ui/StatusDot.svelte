<script lang="ts" module>
	export type { DotStep } from '@orchardlabs/ui/contracts';
</script>

<script lang="ts">
	import StatusDot from '@orchardlabs/ui/components/content/StatusDot.svelte';
	import type { StatusDotProps } from '@orchardlabs/ui/contracts';

	let props: StatusDotProps = $props();
</script>

<StatusDot {...props} />
