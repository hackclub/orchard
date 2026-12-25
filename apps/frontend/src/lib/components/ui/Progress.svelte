<script lang="ts">
	import Progress from '@orchardlabs/ui/components/content/Progress.svelte';
	import type { ProgressProps } from '@orchardlabs/ui/contracts';

	let props: ProgressProps = $props();
</script>

<Progress {...props} />
